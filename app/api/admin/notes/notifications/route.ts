import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import NotesOrder from '@/lib/models/NotesOrder';
import ProductNotificationLog from '@/lib/models/ProductNotificationLog';
import {
  buildProductLaunchEmailContent,
  getNotesSenderEmail,
  sendProductLaunchEmail,
} from '@/lib/email';
import {
  AUDIENCE_SEGMENT_LABELS,
  enqueueProductLaunchNotifications,
  filterUsersForProduct,
  getNextProductRound,
  getTargetedAudienceProfile,
  processProductNotificationBatch,
} from '@/lib/productNotifications';

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();

  const [products, audienceProfile, logAgg, recentLaunchLogs, reminderCount, recentReminders] =
    await Promise.all([
      NotesProduct.find().sort({ createdAt: -1 }).lean() as unknown as Promise<INotesProduct[]>,
      getTargetedAudienceProfile(),
      ProductNotificationLog.aggregate<{
        _id: { productId: unknown; status: string };
        count: number;
      }>([
        { $group: { _id: { productId: '$productId', status: '$status' }, count: { $sum: 1 } } },
      ]),
      ProductNotificationLog.find()
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean(),
      NotesOrder.countDocuments({ paymentStatus: 'pending', reminderSentAt: { $ne: null } }),
      NotesOrder.find({ paymentStatus: 'pending', reminderSentAt: { $ne: null } })
        .sort({ reminderSentAt: -1 })
        .limit(100)
        .select('studentName studentEmail googleEmail productId reminderSentAt')
        .lean(),
    ]);

  const prodNameMap = new Map<string, string>(
    products.map((p) => [String(p._id), p.name])
  );

  const statsMap = new Map<string, { sent: number; pending: number; failed: number }>();
  for (const row of logAgg) {
    const pid = String(row._id.productId);
    const current = statsMap.get(pid) ?? { sent: 0, pending: 0, failed: 0 };
    if (row._id.status === 'sent') current.sent = row.count;
    else if (row._id.status === 'pending') current.pending = row.count;
    else if (row._id.status === 'failed') current.failed = row.count;
    statsMap.set(pid, current);
  }

  const perProduct = products.map((p) => {
    const pid = String(p._id);
    const counts = statsMap.get(pid) ?? { sent: 0, pending: 0, failed: 0 };
    const total = counts.sent + counts.pending + counts.failed;
    const { segment, recipients } = filterUsersForProduct(audienceProfile, p);
    const targetedEligible = recipients.length;

    let status: string = 'Not Sent';
    if (!p.isActive) status = 'Draft / Inactive';
    else if (total === 0) status = 'Not Triggered';
    else if (counts.pending > 0) status = 'Sending in Progress';
    else if (counts.failed > 0) status = 'Completed with Failures';
    else status = 'Completed';

    return {
      productId: pid,
      productName: p.name,
      price: p.price,
      isActive: p.isActive,
      segment,
      segmentLabel: AUDIENCE_SEGMENT_LABELS[segment],
      targetedEligible,
      totalEligible: total > 0 ? total : targetedEligible,
      sent: counts.sent,
      pending: counts.pending,
      failed: counts.failed,
      status,
      schedule: {
        enabled: Boolean(p.notificationSchedule?.enabled),
        intervalMinutes: p.notificationSchedule?.intervalMinutes ?? 1440,
        currentRound: p.notificationSchedule?.currentRound ?? (total > 0 ? 1 : 0),
        maxRounds: p.notificationSchedule?.maxRounds ?? 5,
        nextRunAt: p.notificationSchedule?.nextRunAt ?? null,
        lastRunAt: p.notificationSchedule?.lastRunAt ?? null,
      },
    };
  });

  // Deduplicate recent reminder rows by email for clear viewing
  const seenRemEmails = new Set<string>();
  const uniqueRecentReminders = [];
  for (const r of recentReminders as unknown as Array<{
    _id: unknown;
    studentName?: string;
    studentEmail?: string;
    googleEmail?: string;
    productId: unknown;
    reminderSentAt?: Date;
  }>) {
    const email = (r.studentEmail || r.googleEmail || '').toLowerCase();
    if (!email || seenRemEmails.has(email)) continue;
    seenRemEmails.add(email);
    uniqueRecentReminders.push({
      id: String(r._id),
      studentName: r.studentName || 'Student',
      email,
      productName: prodNameMap.get(String(r.productId)) || 'Study Material',
      sentAt: r.reminderSentAt ?? null,
    });
  }

  const formattedLaunchLogs = (
    recentLaunchLogs as unknown as Array<{
      _id: unknown;
      productId: unknown;
      email: string;
      studentName?: string;
      round?: number;
      status: string;
      attempts: number;
      sentAt?: Date;
      lastError?: string;
      updatedAt?: Date;
    }>
  ).map((l) => ({
    id: String(l._id),
    productName: prodNameMap.get(String(l.productId)) || 'Study Material',
    email: l.email,
    studentName: l.studentName || '',
    round: l.round ?? 1,
    status: l.status,
    attempts: l.attempts,
    sentAt: l.sentAt ?? l.updatedAt ?? null,
    lastError: l.lastError || '',
  }));

  const previewProductId = req.nextUrl.searchParams.get('previewProductId') || '';
  const previewTarget =
    (previewProductId ? products.find((p) => String(p._id) === previewProductId) : undefined) ??
    products.find((p) => p.isActive) ??
    products[0];

  let preview: {
    productId: string;
    productName: string;
    from: string;
    replyTo: string;
    subject: string;
    html: string;
  } | null = null;

  if (previewTarget) {
    const built = buildProductLaunchEmailContent({
      studentName: 'Student',
      productId: String(previewTarget._id),
      productName: previewTarget.name,
      productDescription: previewTarget.description,
      price: previewTarget.price,
      imageUrl: previewTarget.imageUrl,
      features: previewTarget.features,
    });
    preview = {
      productId: String(previewTarget._id),
      productName: previewTarget.name,
      from: `EDU YODHA LLP <${getNotesSenderEmail()}>`,
      replyTo: 'eduyodha1@gmail.com',
      subject: built.subject,
      html: built.html,
    };
  }

  return NextResponse.json({
    success: true,
    totalEligibleRegisteredUsers: audienceProfile.totalUniqueCleanUsers,
    segmentCounts: audienceProfile.segmentCounts,
    perProduct,
    preview,
    recentLaunchLogs: formattedLaunchLogs,
    checkoutReminders: {
      totalPendingOrdersMarkedSent: reminderCount,
      recentUniqueSent: uniqueRecentReminders,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();

  const body = (await req.json()) as {
    mode: 'test' | 'trigger' | 'resend' | 'schedule' | 'retry';
    productId?: string;
    testEmail?: string;
    scope?: 'targeted' | 'all';
    enabled?: boolean;
    intervalMinutes?: number;
    maxRounds?: number;
  };

  if (body.mode === 'test') {
    const testEmail = (body.testEmail || '').trim().toLowerCase();
    if (!body.productId || !testEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(testEmail)) {
      return NextResponse.json(
        { success: false, error: 'Product and valid test email are required.' },
        { status: 400 }
      );
    }
    const product = (await NotesProduct.findById(body.productId).lean()) as INotesProduct | null;
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }
    await sendProductLaunchEmail({
      toEmail: testEmail,
      studentName: 'Test Student',
      productId: String(product._id),
      productName: product.name,
      productDescription: product.description,
      price: product.price,
      imageUrl: product.imageUrl,
      features: product.features,
    });
    return NextResponse.json({ success: true, mode: 'test', sentTo: testEmail });
  }

  if (body.mode === 'trigger') {
    if (!body.productId) {
      return NextResponse.json({ success: false, error: 'productId required.' }, { status: 400 });
    }
    const scope = body.scope === 'all' ? 'all' : 'targeted';
    const enq = await enqueueProductLaunchNotifications(body.productId, 1, scope);
    const batch = await processProductNotificationBatch(20);
    return NextResponse.json({ success: true, ...enq, batch });
  }

  if (body.mode === 'resend') {
    if (!body.productId) {
      return NextResponse.json({ success: false, error: 'productId required.' }, { status: 400 });
    }
    const pendingCount = await ProductNotificationLog.countDocuments({
      productId: body.productId,
      status: 'pending',
    });
    if (pendingCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Wait for the current round (${pendingCount} pending) to finish before starting a new round.`,
        },
        { status: 400 }
      );
    }

    const product = (await NotesProduct.findById(body.productId).lean()) as INotesProduct | null;
    if (!product || !product.isActive) {
      return NextResponse.json(
        { success: false, error: 'Product must be active to send a follow-up round.' },
        { status: 400 }
      );
    }

    const scope = body.scope === 'all' ? 'all' : 'targeted';
    const nextRound = await getNextProductRound(body.productId);
    const enq = await enqueueProductLaunchNotifications(body.productId, nextRound, scope);

    if (product.notificationSchedule?.enabled) {
      const intervalMs = Math.max(20, product.notificationSchedule.intervalMinutes || 1440) * 60 * 1000;
      await NotesProduct.updateOne(
        { _id: product._id },
        { $set: { 'notificationSchedule.nextRunAt': new Date(Date.now() + intervalMs) } }
      );
    }

    const batch = await processProductNotificationBatch(20);
    return NextResponse.json({ success: true, ...enq, batch });
  }

  if (body.mode === 'schedule') {
    if (!body.productId) {
      return NextResponse.json({ success: false, error: 'productId required.' }, { status: 400 });
    }
    const product = (await NotesProduct.findById(body.productId).lean()) as INotesProduct | null;
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }

    const enabled = Boolean(body.enabled);
    const intervalMinutes = Math.min(10080, Math.max(20, Number(body.intervalMinutes) || 1440));
    const maxRounds = Math.min(100, Math.max(0, Number(body.maxRounds ?? 5)));
    const hasExistingLogs = Boolean(
      await ProductNotificationLog.exists({ productId: product._id })
    );
    const currentRound = product.notificationSchedule?.currentRound ?? (hasExistingLogs ? 1 : 0);

    const nextRunAt = enabled
      ? hasExistingLogs
        ? new Date(Date.now() + intervalMinutes * 60 * 1000)
        : new Date()
      : null;

    await NotesProduct.updateOne(
      { _id: product._id },
      {
        $set: {
          'notificationSchedule.enabled': enabled,
          'notificationSchedule.intervalMinutes': intervalMinutes,
          'notificationSchedule.maxRounds': maxRounds,
          'notificationSchedule.currentRound': currentRound,
          'notificationSchedule.nextRunAt': nextRunAt,
        },
      }
    );

    return NextResponse.json({
      success: true,
      mode: 'schedule',
      productName: product.name,
      schedule: {
        enabled,
        intervalMinutes,
        maxRounds,
        currentRound,
        nextRunAt,
      },
    });
  }

  if (body.mode === 'retry') {
    const filter = body.productId
      ? { productId: body.productId, status: 'failed' }
      : { status: 'failed' };
    await ProductNotificationLog.updateMany(filter, { $set: { status: 'pending', attempts: 0 } });
    const batch = await processProductNotificationBatch(20);
    return NextResponse.json({ success: true, batch });
  }

  return NextResponse.json({ success: false, error: 'Invalid mode.' }, { status: 400 });
}
