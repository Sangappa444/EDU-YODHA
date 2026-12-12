/**
 * Admin API: Notes Products
 * GET    /api/admin/notes/products         → list all products + folder buyer counts
 * POST   /api/admin/notes/products         → create product
 * PATCH  /api/admin/notes/products         → update product OR auto-clone a backup batch folder
 * DELETE /api/admin/notes/products?id=xxx  → delete product
 *
 * Protected by admin JWT cookie (same as existing dashboard).
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { connectDB } from '@/lib/db';
import NotesProduct from '@/lib/models/NotesProduct';
import NotesOrder from '@/lib/models/NotesOrder';
import { cloneDriveFolder } from '@/lib/googleDrive';
import {
  enqueueProductLaunchNotifications,
  processProductNotificationBatch,
} from '@/lib/productNotifications';

async function isAdmin(req: NextRequest): Promise<boolean> {
  try {
    const token = req.cookies.get('admin_token')?.value;
    if (!token) return false;
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'eduyodha-fallback-secret');
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

/** Strip full Drive URL to just the folder ID, in case user pastes the full URL */
function sanitizeFolderId(input: string): string {
  const match = input.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : input.trim();
}

function sanitizeBackupFolders(input: unknown, primaryId?: string): string[] {
  const list = Array.isArray(input)
    ? input.map(String)
    : typeof input === 'string'
      ? input.split(/[\s,]+/)
      : [];
  return Array.from(
    new Set(
      list
        .map(sanitizeFolderId)
        .filter((id) => id.length > 0 && id !== primaryId)
    )
  );
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();

  const [products, countsAgg] = await Promise.all([
    NotesProduct.find().sort({ createdAt: -1 }).lean(),
    NotesOrder.aggregate<{ _id: unknown; count: number }>([
      { $match: { accessStatus: 'granted' } },
      { $group: { _id: '$productId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap: Record<string, number> = {};
  for (const row of countsAgg) {
    if (row._id) countMap[String(row._id)] = row.count;
  }

  const enriched = products.map((p) => ({
    ...p,
    grantedCount: countMap[String(p._id)] ?? 0,
  }));

  return NextResponse.json({ success: true, products: enriched });
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const body = (await req.json()) as {
    name: string;
    description?: string;
    price: number;
    imageUrl?: string;
    features?: string;
    googleDriveFolderId: string;
    backupFolderIds?: string[] | string;
    maxUsersPerFolder?: number;
    isActive?: boolean;
    category?: string;
  };
  const primaryId = sanitizeFolderId(body.googleDriveFolderId);
  const backupFolderIds = sanitizeBackupFolders(body.backupFolderIds, primaryId);
  const maxUsersPerFolder = Math.min(550, Math.max(10, Number(body.maxUsersPerFolder) || 450));

  const product = await NotesProduct.create({
    ...body,
    imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '',
    features: typeof body.features === 'string' ? body.features.trim() : '',
    googleDriveFolderId: primaryId,
    backupFolderIds,
    maxUsersPerFolder,
  });

  // Automatically trigger launch email notification queue when published active
  let notificationQueued = 0;
  if (product.isActive) {
    try {
      const enq = await enqueueProductLaunchNotifications(String(product._id));
      notificationQueued = enq.queued;
      // Kick off first background batch immediately; remaining batches are processed every 2 min via cron
      void processProductNotificationBatch(20).catch((err) =>
        console.error('[products POST initial notification batch]', err)
      );
    } catch (err) {
      console.error('[products POST enqueue notification failed]', err);
    }
  }

  return NextResponse.json({ success: true, product, notificationQueued });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const body = (await req.json()) as { id: string; action?: string; [key: string]: unknown };
  const { id, action, ...updates } = body;

  if (action === 'clone_batch') {
    const existing = await NotesProduct.findById(id);
    if (!existing) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const batchNumber = (existing.backupFolderIds?.length ?? 0) + 2;
    const newFolderId = await cloneDriveFolder(
      existing.googleDriveFolderId,
      `${existing.name} - Batch ${batchNumber}`
    );
    existing.backupFolderIds = Array.from(new Set([...(existing.backupFolderIds ?? []), newFolderId]));
    await existing.save();
    return NextResponse.json({ success: true, product: existing, newFolderId });
  }

  if (typeof updates.googleDriveFolderId === 'string') {
    updates.googleDriveFolderId = sanitizeFolderId(updates.googleDriveFolderId);
  }
  if ('backupFolderIds' in updates) {
    const existing = await NotesProduct.findById(id).lean() as { googleDriveFolderId?: string } | null;
    const primaryId =
      typeof updates.googleDriveFolderId === 'string'
        ? updates.googleDriveFolderId
        : existing?.googleDriveFolderId;
    updates.backupFolderIds = sanitizeBackupFolders(updates.backupFolderIds, primaryId);
  }
  if ('maxUsersPerFolder' in updates) {
    updates.maxUsersPerFolder = Math.min(550, Math.max(10, Number(updates.maxUsersPerFolder) || 450));
  }

  const prevProduct = await NotesProduct.findById(id).select('isActive').lean() as { isActive?: boolean } | null;
  const product = await NotesProduct.findByIdAndUpdate(id, updates, { new: true });

  // Trigger automated launch emails if product transitioned from draft/inactive → active
  if (product && prevProduct && !prevProduct.isActive && product.isActive) {
    try {
      await enqueueProductLaunchNotifications(String(product._id));
      void processProductNotificationBatch(20).catch((err) =>
        console.error('[products PATCH initial notification batch]', err)
      );
    } catch (err) {
      console.error('[products PATCH enqueue notification failed]', err);
    }
  }

  return NextResponse.json({ success: true, product });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const id = req.nextUrl.searchParams.get('id');
  await NotesProduct.findByIdAndDelete(id);
  return NextResponse.json({ success: true });
}
