import mongoose from 'mongoose';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import ProductNotificationLog, { IProductNotificationLog } from '@/lib/models/ProductNotificationLog';
import { checkEmail, isBasicEmailValid } from '@/lib/emailValidation';
import { sendProductLaunchEmail } from '@/lib/email';

const SUPPRESSED_BOUNCE_EMAILS = new Set([
  'aleenannamuthh@gmail.com',
  'annmariapaul9895@gmail.com',
  'shahama_z@gmail.com',
  'khanumf231@gmail.com',
  'teenamatilda05@email.com',
]);

export type ProductAudienceSegment =
  | 'engineering'
  | 'nursing'
  | 'kea'
  | 'fda_sda'
  | 'others';

export const AUDIENCE_SEGMENT_LABELS: Record<ProductAudienceSegment, string> = {
  engineering: 'Engineering / VTU Notes',
  nursing: 'BSc Nursing / RGUHS',
  kea: 'KEA / PU Lecturer',
  fda_sda: 'FDA / SDA Competitive',
  others: 'General / Other Resources',
};

export function classifyProductSegment(product: {
  name?: string;
  description?: string;
  category?: string;
}): ProductAudienceSegment {
  const text = `${product.name || ''} ${product.description || ''}`.toLowerCase();

  if (
    product.category === 'nursing' ||
    /\b(nursing|rguhs|gnm|anm)\b/.test(text) ||
    /bsc\s*nursing/.test(text)
  ) {
    return 'nursing';
  }
  if (/\b(fda|sda|kpsc|kas|pdo)\b/.test(text)) {
    return 'fda_sda';
  }
  if (
    product.category === 'kea' ||
    /\b(kea|pu\s*lecturer|kcet|lecturer)\b/.test(text) ||
    /paper[-\s]*(i|ii|1|2)\b/.test(text)
  ) {
    return 'kea';
  }
  if (
    product.category === 'engineering' ||
    /\b(vtu|b\.?e|b\.?tech|bcs\d+|bme\d+|bec\d+|iot|parallel\s*computing|cryptography|deep\s*learning|machine\s*learning|engineering)\b/.test(
      text
    )
  ) {
    return 'engineering';
  }
  return 'others';
}

function isDeliverableStudentEmail(email: string): boolean {
  if (!isBasicEmailValid(email) || SUPPRESSED_BOUNCE_EMAILS.has(email)) return false;
  if (!checkEmail(email).valid) return false;
  if (
    /@(eduyodha\.com|example\.(com|org|net)|hmail\.com|gma\.com|gmail\.vom|gimal\.com|gmail\.comk|dyre\.ko|iugigu\.ko|mali\.con)$/i.test(
      email
    )
  ) {
    return false;
  }
  if (/^(test|fakemail|zaproxy|security-audit|google_user_)/i.test(email)) {
    return false;
  }
  return true;
}

export interface EligibleUser {
  email: string;
  studentName: string;
}

export interface TargetedUserRecord {
  email: string;
  studentName: string;
  segments: Set<ProductAudienceSegment>;
  paidProductIds: Set<string>;
}

export interface TargetedAudienceProfile {
  users: TargetedUserRecord[];
  segmentCounts: Record<ProductAudienceSegment, number>;
  totalUniqueCleanUsers: number;
}

/**
 * Build an interest-segmented audience profile across all MongoDB collections.
 * Each user is mapped only to the study/exam segments they actually interacted with
 * (Engineering/VTU, BSc Nursing, KEA/PU Lecturer, FDA/SDA, or General) and tracks
 * already-paid product IDs so buyers never receive redundant launch promos for the same item.
 */
export async function getTargetedAudienceProfile(): Promise<TargetedAudienceProfile> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected.');

  const userMap = new Map<string, TargetedUserRecord>();

  const ensureUser = (
    rawEmail?: unknown,
    rawName?: unknown,
    segment?: ProductAudienceSegment
  ): TargetedUserRecord | null => {
    if (typeof rawEmail !== 'string') return null;
    const email = rawEmail.trim().toLowerCase();
    if (!isDeliverableStudentEmail(email)) return null;

    const name = typeof rawName === 'string' ? rawName.trim() : '';
    let record = userMap.get(email);
    if (!record) {
      record = {
        email,
        studentName: name,
        segments: new Set<ProductAudienceSegment>(),
        paidProductIds: new Set<string>(),
      };
      userMap.set(email, record);
    } else if (!record.studentName && name) {
      record.studentName = name;
    }

    if (segment) {
      record.segments.add(segment);
    }
    return record;
  };

  const [products, users, orders, apps, enrollments, enquiries] = await Promise.all([
    db
      .collection('notesproducts')
      .find({})
      .project({ name: 1, description: 1, category: 1 })
      .toArray()
      .catch(() => []),
    db
      .collection('users')
      .find({})
      .project({ email: 1, name: 1, fullName: 1, branch: 1, college: 1, year: 1 })
      .toArray()
      .catch(() => []),
    db
      .collection('notesorders')
      .find({})
      .project({ studentEmail: 1, googleEmail: 1, studentName: 1, productId: 1, paymentStatus: 1 })
      .toArray()
      .catch(() => []),
    db
      .collection('applications')
      .find({})
      .project({ email: 1, fullName: 1, courseSemester: 1, domain: 1 })
      .toArray()
      .catch(() => []),
    db
      .collection('enrollments')
      .find({})
      .project({ email: 1, studentEmail: 1, name: 1, studentName: 1, fullName: 1 })
      .toArray()
      .catch(() => []),
    db
      .collection('enquiries')
      .find({})
      .project({ email: 1, fullName: 1, subject: 1, message: 1 })
      .toArray()
      .catch(() => []),
  ]);

  const prodSegmentMap = new Map<string, ProductAudienceSegment>(
    products.map((p) => [
      String(p._id),
      classifyProductSegment({
        name: typeof p.name === 'string' ? p.name : '',
        description: typeof p.description === 'string' ? p.description : '',
        category: typeof p.category === 'string' ? p.category : '',
      }),
    ])
  );

  for (const o of orders) {
    const pid = String(o.productId || '');
    const seg = prodSegmentMap.get(pid) ?? 'others';
    const r1 = ensureUser(o.studentEmail, o.studentName, seg);
    const r2 = ensureUser(o.googleEmail, o.studentName, seg);
    if (o.paymentStatus === 'paid' && pid) {
      r1?.paidProductIds.add(pid);
      r2?.paidProductIds.add(pid);
    }
  }

  for (const a of apps) {
    const txt = `${a.courseSemester || ''} ${a.domain || ''}`.toLowerCase();
    const seg: ProductAudienceSegment = /nursing|rguhs/.test(txt)
      ? 'nursing'
      : /kea|lecturer/.test(txt)
        ? 'kea'
        : 'engineering';
    ensureUser(a.email, a.fullName, seg);
  }

  for (const e of enrollments) {
    ensureUser(e.email || e.studentEmail, e.name || e.studentName || e.fullName, 'engineering');
  }

  for (const u of users) {
    const txt = `${u.branch || ''} ${u.college || ''} ${u.year || ''}`.toLowerCase();
    let seg: ProductAudienceSegment = 'others';
    if (/nursing|rguhs/.test(txt)) seg = 'nursing';
    else if (/kea|lecturer/.test(txt)) seg = 'kea';
    else if (/fda|sda/.test(txt)) seg = 'fda_sda';
    else if (txt.trim()) seg = 'engineering';
    ensureUser(u.email, u.name || u.fullName, seg);
  }

  for (const q of enquiries) {
    const txt = `${q.subject || ''} ${q.message || ''}`.toLowerCase();
    let seg: ProductAudienceSegment = 'others';
    if (/nursing|rguhs/.test(txt)) seg = 'nursing';
    else if (/kea|lecturer/.test(txt)) seg = 'kea';
    else if (/fda|sda/.test(txt)) seg = 'fda_sda';
    else if (/\b(vtu|intern|b\.?e|b\.?tech|bcs\d|notes|engineering)\b/.test(txt)) seg = 'engineering';
    ensureUser(q.email, q.fullName, seg);
  }

  const segmentCounts: Record<ProductAudienceSegment, number> = {
    engineering: 0,
    nursing: 0,
    kea: 0,
    fda_sda: 0,
    others: 0,
  };

  const allUsers = Array.from(userMap.values());
  for (const u of allUsers) {
    if (u.segments.has('engineering')) segmentCounts.engineering++;
    if (u.segments.has('nursing')) segmentCounts.nursing++;
    if (u.segments.has('kea')) segmentCounts.kea++;
    if (u.segments.has('fda_sda')) segmentCounts.fda_sda++;
    if (u.segments.has('others')) segmentCounts.others++;
  }

  return {
    users: allUsers,
    segmentCounts,
    totalUniqueCleanUsers: allUsers.length,
  };
}

export async function getEligibleRegisteredUsers(): Promise<EligibleUser[]> {
  const profile = await getTargetedAudienceProfile();
  return profile.users.map((u) => ({ email: u.email, studentName: u.studentName }));
}

export function filterUsersForProduct(
  profile: TargetedAudienceProfile,
  product: { _id: unknown; name?: string; description?: string; category?: string },
  scope: 'targeted' | 'all' = 'targeted'
): { segment: ProductAudienceSegment; recipients: EligibleUser[] } {
  const pid = String(product._id);
  const segment = classifyProductSegment(product);

  const recipients = profile.users
    .filter((u) => !u.paidProductIds.has(pid) && (scope === 'all' || u.segments.has(segment)))
    .map((u) => ({ email: u.email, studentName: u.studentName }));

  return { segment, recipients };
}

let roundIndexMigrated = false;

/**
 * Safely migrate legacy `(productId, email)` unique index to `(productId, email, round)`
 * so recurring follow-up rounds can run without duplicate-key collisions while still
 * preventing duplicates within the same round.
 */
async function ensureRoundIndexMigrated(): Promise<void> {
  if (roundIndexMigrated) return;
  try {
    const col = ProductNotificationLog.collection;
    const indexes = await col.indexes().catch(() => []);
    const hasLegacyUnique = indexes.some((idx) => idx.name === 'productId_1_email_1');
    if (hasLegacyUnique) {
      await col.dropIndex('productId_1_email_1').catch(() => {});
    }
    await col.updateMany({ round: { $exists: false } }, { $set: { round: 1 } });
    await ProductNotificationLog.syncIndexes().catch(() => {});
    roundIndexMigrated = true;
  } catch (err) {
    console.warn('[productNotifications] round index migration warning:', err);
  }
}

export async function getNextProductRound(productId: string): Promise<number> {
  const [latestLog, product] = await Promise.all([
    ProductNotificationLog.findOne({ productId }).sort({ round: -1 }).select('round').lean() as unknown as Promise<{ round?: number } | null>,
    NotesProduct.findById(productId).select('notificationSchedule.currentRound').lean() as unknown as Promise<{ notificationSchedule?: { currentRound?: number } } | null>,
  ]);
  const maxLogRound = latestLog ? latestLog.round ?? 1 : 0;
  const schedRound = product?.notificationSchedule?.currentRound ?? 0;
  return Math.max(maxLogRound, schedRound) + 1;
}

/**
 * Queue launch notification emails ONLY for users interested in the product's category/segment
 * who have not already purchased this product. Enforces deduplication via `(productId, email, round)`.
 */
export async function enqueueProductLaunchNotifications(
  productId: string,
  round = 1,
  scope: 'targeted' | 'all' = 'targeted'
): Promise<{
  queued: number;
  totalEligible: number;
  round: number;
  scope: 'targeted' | 'all';
  segment?: ProductAudienceSegment;
  segmentLabel?: string;
  skippedReason?: string;
}> {
  await ensureRoundIndexMigrated();

  const product = (await NotesProduct.findById(productId).lean()) as INotesProduct | null;
  if (!product) {
    return { queued: 0, totalEligible: 0, round, scope, skippedReason: 'Product not found' };
  }
  if (!product.isActive) {
    return { queued: 0, totalEligible: 0, round, scope, skippedReason: 'Product is inactive/draft' };
  }

  const profile = await getTargetedAudienceProfile();
  const { segment, recipients } = filterUsersForProduct(profile, product, scope);
  const segmentLabel = scope === 'all' ? 'All Categories' : AUDIENCE_SEGMENT_LABELS[segment];

  if (recipients.length === 0) {
    return { queued: 0, totalEligible: 0, round, scope, segment, segmentLabel };
  }

  const ops = recipients.map((u) => ({
    updateOne: {
      filter: { productId: product._id, email: u.email, round },
      update: {
        $setOnInsert: {
          productId: product._id,
          email: u.email,
          studentName: u.studentName,
          round,
          status: 'pending',
          attempts: 0,
          lastError: '',
        },
      },
      upsert: true,
    },
  }));

  const result = await ProductNotificationLog.bulkWrite(ops, { ordered: false });

  await NotesProduct.updateOne(
    { _id: product._id },
    {
      $set: { 'notificationSchedule.lastRunAt': new Date() },
      $max: { 'notificationSchedule.currentRound': round },
    }
  );

  return {
    queued: result.upsertedCount ?? 0,
    totalEligible: recipients.length,
    round,
    scope,
    segment,
    segmentLabel,
  };
}

/**
 * Trigger due recurring follow-up rounds for active products whose schedule interval elapsed.
 * Never starts a new round while the previous round still has pending emails for that product.
 */
export async function processDueScheduledNotifications(): Promise<{
  triggeredProducts: number;
  totalQueued: number;
}> {
  const now = new Date();
  const dueProducts = (await NotesProduct.find({
    isActive: true,
    'notificationSchedule.enabled': true,
    'notificationSchedule.nextRunAt': { $lte: now },
  }).lean()) as unknown as INotesProduct[];

  if (dueProducts.length === 0) {
    return { triggeredProducts: 0, totalQueued: 0 };
  }

  let triggeredProducts = 0;
  let totalQueued = 0;

  for (const prod of dueProducts) {
    const pid = String(prod._id);
    const sched = prod.notificationSchedule;
    if (!sched || !sched.enabled) continue;

    const maxRounds = sched.maxRounds ?? 5;
    const currentRound = sched.currentRound ?? 0;
    if (maxRounds > 0 && currentRound >= maxRounds) {
      await NotesProduct.updateOne(
        { _id: prod._id },
        { $set: { 'notificationSchedule.enabled': false, 'notificationSchedule.nextRunAt': null } }
      );
      continue;
    }

    // Do not overlap if previous round is still draining
    const stillPending = await ProductNotificationLog.exists({
      productId: prod._id,
      status: 'pending',
    });
    if (stillPending) continue;

    const nextRound = await getNextProductRound(pid);
    const enq = await enqueueProductLaunchNotifications(pid, nextRound);

    const intervalMs = Math.max(20, sched.intervalMinutes || 1440) * 60 * 1000;
    const reachedLimit = maxRounds > 0 && nextRound >= maxRounds;

    await NotesProduct.updateOne(
      { _id: prod._id },
      {
        $set: {
          'notificationSchedule.currentRound': nextRound,
          'notificationSchedule.lastRunAt': now,
          'notificationSchedule.enabled': !reachedLimit,
          'notificationSchedule.nextRunAt': reachedLimit ? null : new Date(Date.now() + intervalMs),
        },
      }
    );

    triggeredProducts++;
    totalQueued += enq.queued;
  }

  return { triggeredProducts, totalQueued };
}

/**
 * Process a safe batch of pending/retryable product launch emails.
 * Called immediately on publish (initial batch) and every 2 minutes via Lightsail cron.
 */
export async function processProductNotificationBatch(
  batchSize = 40
): Promise<{ processed: number; sent: number; failed: number; remaining: number }> {
  const items = (await ProductNotificationLog.find({
    $or: [
      { status: 'pending' },
      { status: 'failed', attempts: { $lt: 3 } },
    ],
  })
    .sort({ status: -1, createdAt: 1 }) // 'pending' before 'failed'
    .limit(batchSize)) as IProductNotificationLog[];

  if (items.length === 0) {
    return { processed: 0, sent: 0, failed: 0, remaining: 0 };
  }

  const productCache = new Map<string, INotesProduct | null>();
  let sent = 0;
  let failed = 0;

  for (const item of items) {
    const pid = String(item.productId);
    if (!productCache.has(pid)) {
      productCache.set(
        pid,
        (await NotesProduct.findById(item.productId).lean()) as INotesProduct | null
      );
    }
    const product = productCache.get(pid);
    if (!product || !product.isActive) {
      await ProductNotificationLog.updateOne(
        { _id: item._id },
        { status: 'failed', attempts: 3, lastError: 'Skipped: product inactive or removed' }
      );
      continue;
    }

    try {
      await sendProductLaunchEmail({
        toEmail: item.email,
        studentName: item.studentName,
        productId: pid,
        productName: product.name,
        productDescription: product.description,
        price: product.price,
        imageUrl: product.imageUrl,
        features: product.features,
      });

      await ProductNotificationLog.updateOne(
        { _id: item._id },
        {
          $set: { status: 'sent', sentAt: new Date(), lastError: '' },
          $inc: { attempts: 1 },
        }
      );
      sent++;
    } catch (err) {
      await ProductNotificationLog.updateOne(
        { _id: item._id },
        {
          $set: { status: 'failed', lastError: String(err).slice(0, 300) },
          $inc: { attempts: 1 },
        }
      );
      failed++;
    }

    // Pace sends cleanly within SES rate limit (~8/sec)
    await new Promise((r) => setTimeout(r, 110));
  }

  const remaining = await ProductNotificationLog.countDocuments({
    $or: [
      { status: 'pending' },
      { status: 'failed', attempts: { $lt: 3 } },
    ],
  });

  return { processed: items.length, sent, failed, remaining };
}
