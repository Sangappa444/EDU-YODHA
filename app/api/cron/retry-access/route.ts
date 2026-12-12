import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder, { INotesOrder } from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import { cloneDriveFolder, countDrivePermissions } from '@/lib/googleDrive';
import { fulfillNotesOrder, getProductFolderCounts } from '@/lib/notesFulfillment';
import { isBasicEmailValid, isUnfixableGoogleEmail } from '@/lib/emailValidation';
import { reconcilePendingOrderWithRazorpay } from '@/lib/razorpayReconcile';
import { sendAdminAlertEmail, sendPendingProductReminderEmail } from '@/lib/email';
import {
  processDueScheduledNotifications,
  processProductNotificationBatch,
} from '@/lib/productNotifications';

export const maxDuration = 60;

/**
 * Self-healing background cron endpoint (runs every 2 minutes on Lightsail):
 * 1. Reconciles recent 'pending' orders with Razorpay in case a student paid and closed the tab/webhook missed.
 * 2. Retries any paid orders whose Drive access is still 'failed' or stuck 'pending'.
 * 3. Periodically pre-clones a backup Drive folder ahead of time when folders near capacity.
 * 4. Sends a throttled alert email to the owner if any valid paid order remains failed.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  await connectDB();

  const now = Date.now();
  const twoMinsAgo = new Date(now - 2 * 60 * 1000);
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);

  // 1. Reconcile recent pending orders against Razorpay (catches dropped UPI redirects / missed webhooks)
  let reconciled = 0;
  let reconciledGranted = 0;
  const recentPending = (await NotesOrder.find({
    paymentStatus: 'pending',
    createdAt: { $gte: oneDayAgo, $lt: twoMinsAgo },
  })
    .sort({ createdAt: -1 })
    .limit(20)) as INotesOrder[];

  for (const order of recentPending) {
    try {
      const res = await reconcilePendingOrderWithRazorpay(order);
      if (res.reconciled) {
        reconciled++;
        if (res.accessStatus === 'granted') reconciledGranted++;
      }
    } catch (err) {
      console.warn('[cron/retry-access] razorpay reconcile error', order._id, err);
    }
  }

  // 2. Retry stuck paid orders
  const stuckOrders = (await NotesOrder.find({
    paymentStatus: 'paid',
    $or: [
      { accessStatus: 'failed' },
      { accessStatus: 'pending', updatedAt: { $lt: twoMinsAgo } },
    ],
  })
    .sort({ updatedAt: 1 })
    .limit(30)) as INotesOrder[];

  let granted = 0;
  let failed = 0;
  let skippedMalformed = 0;
  const alertFailures: string[] = [];

  for (const order of stuckOrders) {
    if (isUnfixableGoogleEmail(order.googleEmail)) {
      skippedMalformed++;
      continue;
    }
    try {
      const res = await fulfillNotesOrder(order, { sendNotifications: true });
      if (res.accessStatus === 'granted') {
        granted++;
      } else {
        failed++;
        alertFailures.push(`${order._id} (${order.googleEmail}): ${res.error ?? 'Unknown error'}`);
      }
    } catch (err) {
      console.error('[cron/retry-access] failed for order', order._id, err);
      failed++;
      alertFailures.push(`${order._id} (${order.googleEmail}): ${String(err)}`);
    }
  }

  if (alertFailures.length > 0) {
    try {
      await sendAdminAlertEmail({
        subject: `${alertFailures.length} paid order(s) failed Drive fulfillment`,
        summary: `The auto-recovery cron could not grant Drive access for:\n\n${alertFailures.join('\n')}`,
      });
    } catch (alertErr) {
      console.error('[cron/retry-access] admin alert email failed:', alertErr);
    }
  }

  // 3. Pre-warm next Drive batch folder periodically (every 15 mins or right after grants, or ?prewarm=1)
  let preCloned = 0;
  const shouldPreWarm =
    req.nextUrl.searchParams.get('prewarm') === '1' ||
    granted > 0 ||
    reconciledGranted > 0 ||
    new Date().getMinutes() % 15 === 0;

  if (shouldPreWarm) {
    const activeProducts = (await NotesProduct.find({ isActive: true }).lean()) as unknown as INotesProduct[];
    for (const product of activeProducts) {
      try {
        const maxPerFolder = product.maxUsersPerFolder || 450;
        const warmThreshold = Math.max(10, maxPerFolder - 50);
        const folders = Array.from(
          new Set([product.googleDriveFolderId, ...(product.backupFolderIds ?? [])].filter(Boolean))
        );
        const counts = await getProductFolderCounts(product);
        let hasRoomyFolder = false;
        for (const fid of folders) {
          if ((counts[fid] ?? 0) >= warmThreshold) continue;
          const actualPerms = await countDrivePermissions(fid).catch(() => 0);
          if (actualPerms < 500) {
            hasRoomyFolder = true;
            break;
          }
        }
        if (!hasRoomyFolder) {
          const batchNumber = (product.backupFolderIds?.length ?? 0) + 2;
          const newFolderId = await cloneDriveFolder(
            product.googleDriveFolderId,
            `${product.name} - Batch ${batchNumber}`
          );
          await NotesProduct.updateOne(
            { _id: product._id },
            { $addToSet: { backupFolderIds: newFolderId } }
          );
          preCloned++;
        }
      } catch (err) {
        console.error('[cron/retry-access] pre-clone failed for product', product._id, err);
      }
    }
  }

  // 4. Send automated 1-time product-specific reminder to unpaid checkout leads (20 mins–24h old)
  let remindersSent = 0;
  const twentyMinsAgo = new Date(now - 20 * 60 * 1000);
  const reminderCandidates = (await NotesOrder.find({
    paymentStatus: 'pending',
    reminderSentAt: null,
    createdAt: { $gte: oneDayAgo, $lt: twentyMinsAgo },
  })
    .sort({ createdAt: -1 })
    .limit(15)) as INotesOrder[];

  const productCache = new Map<string, INotesProduct | null>();
  for (const cand of reminderCandidates) {
    try {
      const targetEmail = (cand.studentEmail || cand.googleEmail || '').trim().toLowerCase();
      if (!isBasicEmailValid(targetEmail)) {
        await NotesOrder.updateOne({ _id: cand._id }, { reminderSentAt: new Date() });
        continue;
      }

      // Never remind if this email already paid for this product
      const alreadyPaid = await NotesOrder.exists({
        productId: cand.productId,
        paymentStatus: 'paid',
        $or: [{ studentEmail: targetEmail }, { googleEmail: targetEmail }],
      });
      if (alreadyPaid) {
        await NotesOrder.updateMany(
          {
            productId: cand.productId,
            paymentStatus: 'pending',
            $or: [{ studentEmail: targetEmail }, { googleEmail: targetEmail }],
          },
          { reminderSentAt: new Date() }
        );
        continue;
      }

      const pid = String(cand.productId);
      if (!productCache.has(pid)) {
        productCache.set(
          pid,
          (await NotesProduct.findById(cand.productId).lean()) as INotesProduct | null
        );
      }
      const prod = productCache.get(pid);
      if (!prod || !prod.isActive) {
        await NotesOrder.updateOne({ _id: cand._id }, { reminderSentAt: new Date() });
        continue;
      }

      await sendPendingProductReminderEmail({
        studentName: cand.studentName,
        studentEmail: targetEmail,
        productId: pid,
        productName: prod.name,
        productDescription: prod.description,
        price: prod.price,
      });

      await NotesOrder.updateMany(
        {
          productId: cand.productId,
          paymentStatus: 'pending',
          $or: [{ studentEmail: targetEmail }, { googleEmail: targetEmail }],
        },
        { reminderSentAt: new Date() }
      );
      remindersSent++;
    } catch (remErr) {
      console.warn('[cron/retry-access] reminder send error', cand._id, remErr);
    }
  }

  // 5. Trigger any recurring per-product scheduled follow-up rounds, then process next batch
  let scheduledTriggered = { triggeredProducts: 0, totalQueued: 0 };
  try {
    scheduledTriggered = await processDueScheduledNotifications();
  } catch (schedErr) {
    console.error('[cron/retry-access] scheduled product notifications error:', schedErr);
  }

  let launchEmails = { processed: 0, sent: 0, failed: 0, remaining: 0 };
  try {
    launchEmails = await processProductNotificationBatch(40);
  } catch (launchErr) {
    console.error('[cron/retry-access] product launch notification batch failed:', launchErr);
  }

  return NextResponse.json({
    success: true,
    reconciled,
    reconciledGranted,
    checked: stuckOrders.length,
    granted,
    failed,
    skippedMalformed,
    preCloned,
    remindersSent,
    scheduledTriggered,
    launchEmails,
  });
}
