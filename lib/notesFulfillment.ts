import NotesOrder, { INotesOrder } from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import {
  cloneDriveFolder,
  countDrivePermissions,
  driveFolderUrl,
  grantDriveAccess,
  isFolderCapacityError,
  isPermanentEmailError,
  permissionExists,
} from '@/lib/googleDrive';
import { isUnfixableGoogleEmail } from '@/lib/emailValidation';
import { sendNotesAccessEmail } from '@/lib/email';
import { sendSMSDelivery } from '@/lib/sms';
import { settleOrderWalletAndReferral } from '@/lib/referrals';

const DEFAULT_MAX_USERS_PER_FOLDER = 450;

async function grantAccessWithRetry(
  folderId: string,
  googleEmail: string,
  retries = 3
): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const { exists, permissionId } = await permissionExists(folderId, googleEmail);
      if (exists) return permissionId;
      return await grantDriveAccess(folderId, googleEmail);
    } catch (err) {
      // Do not keep retrying the same full folder or a permanent invalid-email error
      if (isFolderCapacityError(err) || isPermanentEmailError(err) || i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    }
  }
  throw new Error('Drive grant failed after retries');
}

/**
 * Count granted orders per Drive folder for a given product.
 * Legacy orders without `driveFolderId` count toward the primary folder.
 */
export async function getProductFolderCounts(
  product: Pick<INotesProduct, '_id' | 'googleDriveFolderId'>
): Promise<Record<string, number>> {
  const rows = await NotesOrder.aggregate<{ _id: string | null; count: number }>([
    { $match: { productId: product._id, accessStatus: 'granted' } },
    { $group: { _id: '$driveFolderId', count: { $sum: 1 } } },
  ]);

  const counts: Record<string, number> = {};
  for (const row of rows) {
    const key = row._id && row._id.trim() ? row._id.trim() : product.googleDriveFolderId;
    counts[key] = (counts[key] ?? 0) + row.count;
  }
  return counts;
}

/**
 * Pick an available Drive folder (< maxUsersPerFolder buyers) for this product,
 * or automatically clone the primary folder into a fresh batch folder if all are full.
 */
async function resolveTargetFolder(
  product: INotesProduct,
  excludeFolders: Set<string> = new Set()
): Promise<string> {
  const maxPerFolder = product.maxUsersPerFolder || DEFAULT_MAX_USERS_PER_FOLDER;
  const uniqueFolders = Array.from(
    new Set([product.googleDriveFolderId, ...(product.backupFolderIds ?? [])].filter(Boolean))
  );

  const counts = await getProductFolderCounts(product);

  for (const folderId of uniqueFolders) {
    if (excludeFolders.has(folderId)) continue;
    if ((counts[folderId] ?? 0) < maxPerFolder) {
      try {
        const actualPerms = await countDrivePermissions(folderId);
        if (actualPerms >= 550) {
          excludeFolders.add(folderId);
          continue;
        }
      } catch {
        // Ignore transient count failure — grant step still guards with capacity fallback
      }
      return folderId;
    }
  }

  // All configured folders are full or excluded -> check fresh DB state in case a sibling just cloned one
  const freshProduct = (await NotesProduct.findById(product._id).lean()) as INotesProduct | null;
  if (freshProduct) {
    const freshFolders = Array.from(
      new Set([freshProduct.googleDriveFolderId, ...(freshProduct.backupFolderIds ?? [])].filter(Boolean))
    );
    const freshCounts = await getProductFolderCounts(freshProduct);
    for (const folderId of freshFolders) {
      if (excludeFolders.has(folderId)) continue;
      if ((freshCounts[folderId] ?? 0) < maxPerFolder) {
        try {
          const actualPerms = await countDrivePermissions(folderId);
          if (actualPerms >= 550) {
            excludeFolders.add(folderId);
            continue;
          }
        } catch {
          // Non-fatal
        }
        return folderId;
      }
    }
  }

  // Clone the primary folder into a clean new batch folder
  const batchNumber = (freshProduct?.backupFolderIds?.length ?? product.backupFolderIds?.length ?? 0) + 2;
  const newFolderName = `${product.name} - Batch ${batchNumber}`;
  const newFolderId = await cloneDriveFolder(product.googleDriveFolderId, newFolderName);

  await NotesProduct.updateOne(
    { _id: product._id },
    { $addToSet: { backupFolderIds: newFolderId } }
  );

  return newFolderId;
}

export interface FulfillResult {
  accessStatus: 'granted' | 'failed';
  driveFolderId: string;
  driveFolderUrl: string | null;
  error?: string;
}

/**
 * Grant Drive access (with auto-batching/cloning) + send notifications for a paid order.
 * Safe to call repeatedly (idempotent if already granted).
 */
export async function fulfillNotesOrder(
  order: INotesOrder,
  options: { sendNotifications?: boolean } = {}
): Promise<FulfillResult> {
  const { sendNotifications = true } = options;

  const product = (await NotesProduct.findById(order.productId).lean()) as INotesProduct | null;
  if (!product) {
    throw new Error('Product not found for order.');
  }

  // Already granted — return exact folder URL
  if (order.paymentStatus === 'paid' && order.accessStatus === 'granted') {
    await settleOrderWalletAndReferral(order);
    const effectiveFolderId = order.driveFolderId || product.googleDriveFolderId;
    if (!order.driveFolderId && effectiveFolderId) {
      order.driveFolderId = effectiveFolderId;
      await order.save();
    }
    return {
      accessStatus: 'granted',
      driveFolderId: effectiveFolderId,
      driveFolderUrl: effectiveFolderId ? driveFolderUrl(effectiveFolderId) : null,
    };
  }

  if (order.paymentStatus !== 'paid') {
    return {
      accessStatus: 'failed',
      driveFolderId: '',
      driveFolderUrl: null,
      error: 'Order payment is not confirmed.',
    };
  }

  await settleOrderWalletAndReferral(order);

  if (isUnfixableGoogleEmail(order.googleEmail)) {
    const errText = `Invalid or non-Google Drive email (${order.googleEmail}). Student must update to a valid @gmail.com email.`;
    order.accessStatus = 'failed';
    order.lastError = errText;
    await order.save();
    return {
      accessStatus: 'failed',
      driveFolderId: '',
      driveFolderUrl: null,
      error: errText,
    };
  }

  let targetFolderId = '';
  let permissionId = '';
  let lastError: unknown;

  try {
    targetFolderId =
      order.driveFolderId && order.driveFolderId.trim()
        ? order.driveFolderId.trim()
        : await resolveTargetFolder(product);

    try {
      permissionId = await grantAccessWithRetry(targetFolderId, order.googleEmail);
    } catch (firstErr) {
      if (!isFolderCapacityError(firstErr)) throw firstErr;
      // Current folder hit Google limit — move to a fresh cloned batch folder and retry once
      const excluded = new Set([targetFolderId]);
      targetFolderId = await resolveTargetFolder(product, excluded);
      permissionId = await grantAccessWithRetry(targetFolderId, order.googleEmail);
    }
  } catch (err) {
    lastError = err;
    console.error('[fulfillNotesOrder Drive failed]', err);
  }

  if (permissionId && targetFolderId) {
    order.accessStatus = 'granted';
    order.drivePermissionId = permissionId;
    order.driveFolderId = targetFolderId;
    order.lastError = '';
    await order.save();

    const folderUrl = driveFolderUrl(targetFolderId);

    if (sendNotifications) {
      try {
        await sendNotesAccessEmail({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          googleEmail: order.googleEmail,
          productName: product.name,
          razorpayPaymentId: order.razorpayPaymentId,
          driveFolderUrl: folderUrl,
        });
      } catch (emailErr) {
        console.error('[Email send failed]', emailErr);
      }

      if (order.mobileNumber) {
        try {
          await sendSMSDelivery({
            mobileNumber: order.mobileNumber,
            studentName: order.studentName,
            productName: product.name,
            driveFolderUrl: folderUrl,
            razorpayPaymentId: order.razorpayPaymentId,
          });
        } catch (smsErr) {
          console.error('[SMS send failed]', smsErr);
        }
      }
    }

    return {
      accessStatus: 'granted',
      driveFolderId: targetFolderId,
      driveFolderUrl: folderUrl,
    };
  }

  const errText = lastError ? String(lastError).slice(0, 400) : 'Drive grant failed.';
  order.accessStatus = 'failed';
  order.lastError = errText;
  await order.save();

  return {
    accessStatus: 'failed',
    driveFolderId: targetFolderId,
    driveFolderUrl: null,
    error: errText,
  };
}
