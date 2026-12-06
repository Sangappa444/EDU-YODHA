import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import { cloneDriveFolder, countDrivePermissions } from '@/lib/googleDrive';
import { fulfillNotesOrder, getProductFolderCounts } from '@/lib/notesFulfillment';

export const maxDuration = 60;

/**
 * Cron endpoint:
 * 1. Automatically retries any paid orders whose Drive access is still 'failed' or stuck 'pending'.
 * 2. Pre-clones a backup Drive folder ahead of time when a product's folders are within 50 buyers of filling up.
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

  const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
  const stuckOrders = await NotesOrder.find({
    paymentStatus: 'paid',
    $or: [
      { accessStatus: 'failed' },
      { accessStatus: 'pending', updatedAt: { $lt: fiveMinsAgo } },
    ],
  })
    .sort({ updatedAt: 1 })
    .limit(30);

  let granted = 0;
  let failed = 0;

  for (const order of stuckOrders) {
    try {
      const res = await fulfillNotesOrder(order, { sendNotifications: true });
      if (res.accessStatus === 'granted') granted++;
      else failed++;
    } catch (err) {
      console.error('[cron/retry-access] failed for order', order._id, err);
      failed++;
    }
  }

  // Pre-warm next Drive batch folder if all existing folders for an active product are within 50 buyers of limit
  let preCloned = 0;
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

  return NextResponse.json({
    success: true,
    checked: stuckOrders.length,
    granted,
    failed,
    preCloned,
  });
}
