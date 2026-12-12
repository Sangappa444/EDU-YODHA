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

/**
 * Aggregate all unique valid registered user / student emails from existing MongoDB collections
 * (`users`, `notesorders`, `applications`, `enquiries`, `enrollments`).
 */
export async function getEligibleRegisteredUsers(): Promise<EligibleUser[]> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected.');

  const userMap = new Map<string, string>();

  const collect = (rawEmail?: unknown, rawName?: unknown) => {
    if (typeof rawEmail !== 'string') return;
    const email = rawEmail.trim().toLowerCase();
    if (!isDeliverableStudentEmail(email)) return;
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const existingName = userMap.get(email);
    if (existingName === undefined || (!existingName && name)) {
      userMap.set(email, name);
    }
  };

  const [users, paidOrders, pendingOrders, apps, enrollments, enquiries] = await Promise.all([
    db.collection('users').find({}).project({ email: 1, name: 1, fullName: 1 }).toArray().catch(() => []),
    db.collection('notesorders').find({ paymentStatus: 'paid' }).project({ studentEmail: 1, googleEmail: 1, studentName: 1 }).toArray().catch(() => []),
    db.collection('notesorders').find({ paymentStatus: 'pending' }).sort({ createdAt: -1 }).project({ studentEmail: 1, googleEmail: 1, studentName: 1 }).toArray().catch(() => []),
    db.collection('applications').find({}).project({ email: 1, fullName: 1 }).toArray().catch(() => []),
    db.collection('enrollments').find({}).project({ email: 1, studentEmail: 1, name: 1, fullName: 1 }).toArray().catch(() => []),
    db.collection('enquiries').find({}).project({ email: 1, fullName: 1 }).toArray().catch(() => []),
  ]);

  for (const u of users) collect(u.email, u.name || u.fullName);
  for (const o of paidOrders) {
    collect(o.studentEmail, o.studentName);
    collect(o.googleEmail, o.studentName);
  }
  for (const o of pendingOrders) {
    collect(o.studentEmail, o.studentName);
    collect(o.googleEmail, o.studentName);
  }
  for (const a of apps) collect(a.email, a.fullName);
  for (const e of enrollments) collect(e.email || e.studentEmail, e.name || e.fullName);
  for (const q of enquiries) collect(q.email, q.fullName);

  return Array.from(userMap.entries()).map(([email, studentName]) => ({ email, studentName }));
}

/**
 * Queue launch notification emails for all eligible registered users when an active product is published.
 * Enforces duplicate prevention via unique index on `(productId, email)`.
 */
export async function enqueueProductLaunchNotifications(
  productId: string
): Promise<{ queued: number; totalEligible: number; skippedReason?: string }> {
  const product = (await NotesProduct.findById(productId).lean()) as INotesProduct | null;
  if (!product) {
    return { queued: 0, totalEligible: 0, skippedReason: 'Product not found' };
  }
  if (!product.isActive) {
    return { queued: 0, totalEligible: 0, skippedReason: 'Product is inactive/draft' };
  }

  const eligible = await getEligibleRegisteredUsers();
  if (eligible.length === 0) {
    return { queued: 0, totalEligible: 0 };
  }

  const ops = eligible.map((u) => ({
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
    totalEligible: eligible.length,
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
      // Product deleted or unpublished — do not send for inactive/draft products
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
