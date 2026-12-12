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

  if (/\b(nursing|rguhs|gnm|anm)\b/.test(text) || /bsc\s*nursing/.test(text)) {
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
  product: { _id: unknown; name?: string; description?: string; category?: string }
): { segment: ProductAudienceSegment; recipients: EligibleUser[] } {
  const pid = String(product._id);
  const segment = classifyProductSegment(product);

  const recipients = profile.users
    .filter((u) => u.segments.has(segment) && !u.paidProductIds.has(pid))
    .map((u) => ({ email: u.email, studentName: u.studentName }));

  return { segment, recipients };
}

/**
 * Queue launch notification emails ONLY for users interested in the product's category/segment
 * who have not already purchased this product. Enforces deduplication via `(productId, email)`.
 */
export async function enqueueProductLaunchNotifications(productId: string): Promise<{
  queued: number;
  totalEligible: number;
  segment?: ProductAudienceSegment;
  segmentLabel?: string;
  skippedReason?: string;
}> {
  const product = (await NotesProduct.findById(productId).lean()) as INotesProduct | null;
  if (!product) {
    return { queued: 0, totalEligible: 0, skippedReason: 'Product not found' };
  }
  if (!product.isActive) {
    return { queued: 0, totalEligible: 0, skippedReason: 'Product is inactive/draft' };
  }

  const profile = await getTargetedAudienceProfile();
  const { segment, recipients } = filterUsersForProduct(profile, product);
  const segmentLabel = AUDIENCE_SEGMENT_LABELS[segment];

  if (recipients.length === 0) {
    return { queued: 0, totalEligible: 0, segment, segmentLabel };
  }

  const ops = recipients.map((u) => ({
    updateOne: {
      filter: { productId: product._id, email: u.email },
      update: {
        $setOnInsert: {
          productId: product._id,
          email: u.email,
          studentName: u.studentName,
          status: 'pending',
          attempts: 0,
          lastError: '',
        },
      },
      upsert: true,
    },
  }));

  const result = await ProductNotificationLog.bulkWrite(ops, { ordered: false });
  return {
    queued: result.upsertedCount ?? 0,
    totalEligible: recipients.length,
    segment,
    segmentLabel,
  };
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
