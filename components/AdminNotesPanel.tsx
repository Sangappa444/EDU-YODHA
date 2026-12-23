'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Plus, Edit2, Trash2, RefreshCw, CheckCircle2,
  XCircle, AlertCircle, Eye, ExternalLink, Search, Download, Copy, Check, Mail, Send, Gift
} from 'lucide-react';

import {
  ENGINEERING_ALL_SEMESTERS,
  ENGINEERING_ODD_SEMESTERS,
  ENGINEERING_SCHEMES,
  NOTES_CATEGORIES,
  NotesCategory,
  formatSemesterLabel,
  getNotesCategoryMeta,
} from '@/lib/notesCategories';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  features?: string;
  googleDriveFolderId: string;
  backupFolderIds?: string[];
  maxUsersPerFolder?: number;
  grantedCount?: number;
  isActive: boolean;
  category: NotesCategory;
  scheme?: string;
  semester?: string;
}

interface ProductScheduleInfo {
  enabled: boolean;
  intervalMinutes: number;
  currentRound: number;
  maxRounds: number;
  nextRunAt: string | null;
  lastRunAt: string | null;
}

interface ProductNotificationStat {
  productId: string;
  productName: string;
  price: number;
  isActive: boolean;
  segment?: string;
  segmentLabel?: string;
  targetedEligible?: number;
  totalEligible: number;
  sent: number;
  pending: number;
  failed: number;
  status: string;
  schedule?: ProductScheduleInfo;
}

interface LaunchLogRow {
  id: string;
  productName: string;
  email: string;
  studentName: string;
  round?: number;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  sentAt: string | null;
  lastError: string;
}

interface ReminderRow {
  id: string;
  studentName: string;
  email: string;
  productName: string;
  sentAt: string | null;
}

interface EmailPreviewData {
  productId: string;
  productName: string;
  from: string;
  replyTo: string;
  subject: string;
  html: string;
}

interface NotificationDashboardData {
  totalEligibleRegisteredUsers: number;
  segmentCounts?: {
    engineering?: number;
    nursing?: number;
    kea?: number;
    fda_sda?: number;
    others?: number;
  };
  perProduct: ProductNotificationStat[];
  preview: EmailPreviewData | null;
  recentLaunchLogs: LaunchLogRow[];
  checkoutReminders: {
    totalPendingOrdersMarkedSent: number;
    recentUniqueSent: ReminderRow[];
  };
}

interface PopulatedProduct {
  name: string;
  price: number;
  googleDriveFolderId: string;
}

interface Order {
  _id: string;
  studentName: string;
  studentEmail: string;
  googleEmail: string;
  mobileNumber: string;
  productId: PopulatedProduct;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentStatus: 'pending' | 'paid' | 'failed';
  accessStatus: 'pending' | 'granted' | 'failed' | 'revoked';
  drivePermissionId: string;
  driveFolderId?: string;
  createdAt: string;
}

interface AdminReferrerRow {
  _id: string;
  name: string;
  email: string;
  referralCode?: string;
  walletBalance: number;
  totalReferralEarned: number;
  totalWalletUsed: number;
  referralCount: number;
  referralBlocked?: boolean;
}

interface AdminReferralOrderRow {
  orderId: string;
  buyerName: string;
  buyerEmail: string;
  productName: string;
  originalPrice: number;
  walletAmountUsed: number;
  cashAmountPaid: number;
  referralRewardAmount: number;
  referralCode: string;
  referrerName: string;
  referrerEmail: string;
  createdAt: string;
}

interface AdminReferralDashboard {
  summary: {
    totalWalletBalance: number;
    totalEarned: number;
    totalUsed: number;
    totalReferrals: number;
  };
  referrers: AdminReferrerRow[];
  referralOrders: AdminReferralOrderRow[];
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    paid: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
    granted: 'bg-emerald-100 text-emerald-700',
    revoked: 'bg-slate-200 text-slate-500',
  };
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${styles[status] ?? 'bg-slate-100 text-slate-500'}`}>
      {status}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminNotesPanel() {
  const [tab, setTab] = useState<'products' | 'orders' | 'notifications' | 'referrals'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifData, setNotifData] = useState<NotificationDashboardData | null>(null);
  const [referralAdminData, setReferralAdminData] = useState<AdminReferralDashboard | null>(null);
  const [notifLogView, setNotifLogView] = useState<'launch' | 'reminders'>('reminders');
  const [testEmailInput, setTestEmailInput] = useState('sangappaa92@gmail.com');
  const [showEmailPreview, setShowEmailPreview] = useState(true);
  const [previewProductId, setPreviewProductId] = useState('');
  const [notifFeedback, setNotifFeedback] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string>('');

  // Product form
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    features: '',
    googleDriveFolderId: '',
    backupFolderIds: '',
    maxUsersPerFolder: '450',
    isActive: true,
    category: 'others' as NotesCategory,
    scheme: '',
    semester: '',
  });
  const [productFormError, setProductFormError] = useState('');

  // Order detail modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchProducts = useCallback(async () => {
    const res = await fetch('/api/admin/notes/products');
    const d = await res.json() as { products: Product[] };
    setProducts(d.products ?? []);
  }, []);

  const fetchOrders = useCallback(async () => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await fetch(`/api/admin/notes/orders${q}`);
    const d = await res.json() as { orders: Order[] };
    setOrders(d.orders ?? []);
  }, [search]);

  const fetchNotifications = useCallback(async (overrideProductId?: string) => {
    try {
      const pid = overrideProductId ?? previewProductId;
      const qs = pid ? `?previewProductId=${encodeURIComponent(pid)}` : '';
      const res = await fetch(`/api/admin/notes/notifications${qs}`);
      const d = (await res.json()) as { success?: boolean } & NotificationDashboardData;
      if (d.success) {
        setNotifData(d);
        if (!pid && d.preview?.productId) {
          setPreviewProductId(d.preview.productId);
        }
      }
    } catch {
      // non-fatal
    }
  }, [previewProductId]);

  const fetchReferrals = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/referrals');
      const d = (await res.json()) as { success?: boolean } & AdminReferralDashboard;
      if (d.success) {
        setReferralAdminData({
          summary: d.summary,
          referrers: d.referrers ?? [],
          referralOrders: d.referralOrders ?? [],
        });
      }
    } catch {
      // non-fatal
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchProducts(), fetchOrders(), fetchNotifications(), fetchReferrals()]);
    setLoading(false);
  }, [fetchProducts, fetchOrders, fetchNotifications, fetchReferrals]);

  async function toggleReferralBlock(userId: string, block: boolean) {
    setActionLoading(userId + 'refblock');
    try {
      await fetch('/api/admin/referrals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, referralBlocked: block }),
      });
      await fetchReferrals();
    } finally {
      setActionLoading('');
    }
  }

  async function triggerNotificationAction(
    mode: 'test' | 'trigger' | 'resend' | 'retry',
    productId?: string,
    scope: 'targeted' | 'all' = 'targeted'
  ) {
    setActionLoading((productId ?? 'all') + mode + scope);
    setNotifFeedback('');
    try {
      const res = await fetch('/api/admin/notes/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          productId,
          scope,
          testEmail: testEmailInput.trim(),
        }),
      });
      const d = (await res.json()) as {
        success: boolean;
        sentTo?: string;
        queued?: number;
        round?: number;
        totalEligible?: number;
        segmentLabel?: string;
        batch?: { sent: number; failed: number; remaining: number };
        error?: string;
      };
      if (!d.success) {
        setNotifFeedback(d.error || 'Notification action failed.');
      } else if (mode === 'test') {
        setNotifFeedback(`Test launch email sent to ${d.sentTo}.`);
      } else if (mode === 'trigger' || mode === 'resend') {
        setNotifFeedback(
          `Round ${d.round ?? 1} (${d.segmentLabel ?? 'matching category'} only): queued ${d.queued ?? 0} interested non-buyers; sent ${d.batch?.sent ?? 0} immediately (${d.batch?.remaining ?? 0} remaining in 2-min cron queue).`
        );
      } else {
        setNotifFeedback(`Retried failed deliveries: ${d.batch?.sent ?? 0} sent, ${d.batch?.remaining ?? 0} remaining.`);
      }
      await fetchNotifications();
    } finally {
      setActionLoading('');
    }
  }

  async function updateProductSchedule(
    productId: string,
    enabled: boolean,
    intervalMinutes: number,
    maxRounds: number
  ) {
    setActionLoading(productId + 'schedule');
    setNotifFeedback('');
    try {
      const res = await fetch('/api/admin/notes/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'schedule',
          productId,
          enabled,
          intervalMinutes,
          maxRounds,
        }),
      });
      const d = (await res.json()) as {
        success: boolean;
        productName?: string;
        schedule?: { enabled: boolean; intervalMinutes: number; maxRounds: number; nextRunAt?: string | null };
        error?: string;
      };
      if (!d.success) {
        setNotifFeedback(d.error || 'Failed to update schedule.');
      } else if (!enabled) {
        setNotifFeedback(`Auto-repeat turned off for ${d.productName ?? 'product'}.`);
      } else {
        const label =
          intervalMinutes === 20
            ? 'every 20 minutes'
            : intervalMinutes === 60
              ? 'every 1 hour'
              : intervalMinutes === 360
                ? 'every 6 hours'
                : 'daily (every 24 hours)';
        const nextStr = d.schedule?.nextRunAt ? new Date(d.schedule.nextRunAt).toLocaleString('en-IN') : 'soon';
        setNotifFeedback(
          `Scheduled ${d.productName ?? 'product'} ${label} (max ${maxRounds === 0 ? 'unlimited' : `${maxRounds} rounds`}). Next run: ${nextStr}.`
        );
      }
      await fetchNotifications();
    } finally {
      setActionLoading('');
    }
  }

  useEffect(() => { refresh(); }, [refresh]);

  // Debounce search for orders
  useEffect(() => {
    if (tab === 'orders') {
      const t = setTimeout(() => fetchOrders(), 300);
      return () => clearTimeout(t);
    }
  }, [search, tab, fetchOrders]);

  async function saveProduct() {
    if (!productForm.name.trim() || !productForm.googleDriveFolderId.trim() || !productForm.price) {
      setProductFormError('Name, Folder ID and Price are required.');
      return;
    }
    setProductFormError('');
    const payload = {
      ...productForm,
      price: Number(productForm.price),
      maxUsersPerFolder: Number(productForm.maxUsersPerFolder) || 450,
      backupFolderIds: productForm.backupFolderIds,
      id: editingProduct?._id,
    };
    const method = editingProduct ? 'PATCH' : 'POST';
    await fetch('/api/admin/notes/products', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setShowForm(false);
    setEditingProduct(null);
    setProductForm({ name: '', description: '', price: '', imageUrl: '', features: '', googleDriveFolderId: '', backupFolderIds: '', maxUsersPerFolder: '450', isActive: true, category: 'others', scheme: '', semester: '' });
    await Promise.all([fetchProducts(), fetchNotifications()]);
  }

  async function cloneBatchFolder(product: Product) {
    if (!confirm(`Create a duplicate backup Drive folder for "${product.name}"?`)) return;
    setActionLoading(product._id + 'clone');
    try {
      const res = await fetch('/api/admin/notes/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: product._id, action: 'clone_batch' }),
      });
      const d = await res.json() as { success: boolean; error?: string };
      if (!d.success) alert(d.error ?? 'Failed to clone Drive folder.');
      await fetchProducts();
    } finally {
      setActionLoading('');
    }
  }

  async function deleteProduct(id: string) {
    if (!confirm('Delete this product? This will not revoke existing access.')) return;
    await fetch(`/api/admin/notes/products?id=${id}`, { method: 'DELETE' });
    await fetchProducts();
  }

  async function orderAction(orderId: string, action: 'retry' | 'revoke') {
    setActionLoading(orderId + action);
    try {
      const res = await fetch('/api/admin/notes/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action }),
      });
      const d = await res.json() as { success: boolean; error?: string };
      if (!d.success) alert(d.error ?? 'Action failed.');
      await fetchOrders();
      if (selectedOrder?._id === orderId) setSelectedOrder(null);
    } finally {
      setActionLoading('');
    }
  }

  function exportCSV() {
    const rows = [
      ['Name', 'Email', 'Google Email', 'Product', 'Amount', 'Payment', 'Access', 'Date'],
      ...orders.map(o => [
        o.studentName, o.studentEmail, o.googleEmail,
        o.productId?.name ?? '',
        o.productId?.price ?? '',
        o.paymentStatus, o.accessStatus,
        new Date(o.createdAt).toLocaleDateString('en-IN'),
      ]),
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `eduyodha-notes-orders-${Date.now()}.csv`;
    a.click();
  }

  const stats = {
    products: products.length,
    activeProducts: products.filter(p => p.isActive).length,
    totalOrders: orders.length,
    paidOrders: orders.filter(o => o.paymentStatus === 'paid').length,
    grantedOrders: orders.filter(o => o.accessStatus === 'granted').length,
    failedAccess: orders.filter(o => o.accessStatus === 'failed').length,
  };

  return (
    <div>
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-6">
        {[
          { label: 'Total Products', value: stats.products },
          { label: 'Active Products', value: stats.activeProducts },
          { label: 'Total Orders', value: stats.totalOrders },
          { label: 'Paid', value: stats.paidOrders },
          { label: 'Access Granted', value: stats.grantedOrders },
          { label: 'Access Failed', value: stats.failedAccess },
        ].map(s => (
          <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xl font-bold text-[#0f172a]">{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 gap-4 flex-wrap">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('products')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === 'products' ? 'bg-[#1e40af] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <BookOpen className="w-4 h-4" /> Products ({products.length})
            </button>
            <button
              onClick={() => setTab('orders')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === 'orders' ? 'bg-[#1e40af] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <CheckCircle2 className="w-4 h-4" /> Orders ({orders.length})
            </button>
            <button
              onClick={() => setTab('notifications')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === 'notifications' ? 'bg-[#1e40af] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Mail className="w-4 h-4" /> Email Notifications
            </button>
            <button
              onClick={() => setTab('referrals')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === 'referrals' ? 'bg-[#1e40af] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Gift className="w-4 h-4" /> Referrals &amp; Wallets ({referralAdminData?.summary.totalReferrals ?? 0})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {tab === 'orders' && (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search student or email…"
                    className="border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30 w-56"
                  />
                </div>
                <button onClick={exportCSV} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 border border-slate-200 px-3 py-2 rounded-lg">
                  <Download className="w-4 h-4" /> CSV
                </button>
              </>
            )}
            {tab === 'products' && (
              <button
                onClick={() => { setShowForm(true); setEditingProduct(null); setProductForm({ name: '', description: '', price: '', imageUrl: '', features: '', googleDriveFolderId: '', backupFolderIds: '', maxUsersPerFolder: '450', isActive: true, category: 'others', scheme: '', semester: '' }); }}
                className="flex items-center gap-2 bg-[#1e40af] text-white px-4 py-2 rounded-lg text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            )}
            <button onClick={refresh} className="text-slate-400 hover:text-slate-600">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mr-2" /> Loading…
          </div>
        ) : tab === 'products' ? (
          /* ─── Products Table ─── */
          <div className="overflow-x-auto">
            {products.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No products yet. Add your first notes product.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {['Name', 'Category', 'Price', 'Drive Folder & Batches', 'Status', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map(p => {
                    const batchCount = 1 + (p.backupFolderIds?.length ?? 0);
                    const maxUsers = p.maxUsersPerFolder || 450;
                    const grantedCount = p.grantedCount ?? 0;
                    return (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold text-[#0f172a]">{p.name}</td>
                      <td className="px-5 py-4">
                        {(() => {
                          const cat = getNotesCategoryMeta(p.category);
                          return (
                            <div className="flex flex-col items-start gap-1">
                              <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${cat.badgeClass}`}>
                                {cat.adminLabel}
                              </span>
                              {p.category === 'engineering' && (p.scheme || p.semester) && (
                                <span className="text-[11px] font-medium text-slate-500">
                                  {p.scheme ? `${p.scheme} Scheme` : ''}{p.scheme && p.semester ? ' · ' : ''}{p.semester ? formatSemesterLabel(p.semester) : ''}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-5 py-4 text-slate-700">₹{p.price}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <a href={`https://drive.google.com/drive/folders/${p.googleDriveFolderId}`} target="_blank" rel="noopener noreferrer" className="text-[#1e40af] hover:underline flex items-center gap-1">
                            {p.googleDriveFolderId.slice(0, 16)}… <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(`https://drive.google.com/drive/folders/${p.googleDriveFolderId}`);
                              setCopiedId(p._id);
                              setTimeout(() => setCopiedId(''), 2000);
                            }}
                            title="Copy shareable link"
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-all ${copiedId === p._id ? 'bg-green-50 border-green-300 text-green-600' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
                          >
                            {copiedId === p._id ? <><Check className="w-3 h-3" /> Copied!</> : <><Copy className="w-3 h-3" /> Copy Link</>}
                          </button>
                        </div>
                        <p className="font-sans text-[11px] text-slate-400 mt-1">
                          {grantedCount} granted · {batchCount} folder{batchCount > 1 ? 's' : ''} ({batchCount * maxUsers} cap, auto-clones)
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={p.isActive ? 'paid' : 'pending'} />
                        <span className="ml-1 text-xs text-slate-400">{p.isActive ? 'Active' : 'Inactive'}</span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setEditingProduct(p);
                              setProductForm({
                                name: p.name,
                                description: p.description,
                                price: String(p.price),
                                imageUrl: p.imageUrl ?? '',
                                features: p.features ?? '',
                                googleDriveFolderId: p.googleDriveFolderId,
                                backupFolderIds: (p.backupFolderIds ?? []).join(', '),
                                maxUsersPerFolder: String(p.maxUsersPerFolder || 450),
                                isActive: p.isActive,
                                category: p.category ?? 'others',
                                scheme: p.scheme ?? '',
                                semester: p.semester ?? '',
                              });
                              setShowForm(true);
                            }}
                            className="text-[#1e40af] hover:underline text-xs flex items-center gap-1"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            disabled={actionLoading === p._id + 'clone'}
                            onClick={() => cloneBatchFolder(p)}
                            title="Clone a backup Drive folder now"
                            className="text-emerald-600 hover:underline text-xs flex items-center gap-1 disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5" /> {actionLoading === p._id + 'clone' ? 'Cloning…' : 'Batch'}
                          </button>
                          <button onClick={() => deleteProduct(p._id)} className="text-red-500 hover:underline text-xs flex items-center gap-1">
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : tab === 'notifications' ? (
          /* ─── Email Notifications Status & Delivery Proof ─── */
          <div className="p-6 space-y-6">
            {notifFeedback && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 font-medium">
                {notifFeedback}
              </div>
            )}

            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Eligible Registered Students</p>
                <p className="text-2xl font-bold text-[#0f172a] mt-1">
                  {notifData?.totalEligibleRegisteredUsers ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Auto-notified when new active products publish</p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs text-emerald-700">Checkout Reminder Emails Sent</p>
                <p className="text-2xl font-bold text-emerald-800 mt-1">
                  {notifData?.checkoutReminders.totalPendingOrdersMarkedSent ?? 0}
                </p>
                <p className="text-[11px] text-emerald-700/80 mt-1">Unpaid product form leads contacted via notes@eduyodha.com</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <label className="block text-xs font-semibold text-slate-600">Test Email Address (Preview Before Bulk)</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={testEmailInput}
                    onChange={(e) => setTestEmailInput(e.target.value)}
                    placeholder="your-test@gmail.com"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    disabled={!notifData?.preview?.productId || actionLoading === (notifData?.preview?.productId ?? '') + 'testtargeted'}
                    onClick={() => notifData?.preview?.productId && triggerNotificationAction('test', notifData.preview.productId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Send className="w-3 h-3" /> Send Test
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmailPreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e40af] hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" /> {showEmailPreview ? 'Hide Live Email Template Preview' : 'Show Live Email Template Preview'}
                </button>
              </div>
            </div>

            {/* Interest-Segmented Audience Breakdown (No Cross-Category Mixing) */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="text-xs font-bold text-[#0f172a] uppercase tracking-wide">
                    Smart Category-Targeted Audiences (Interested Users Only)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Each product automatically emails only students interested in that category and skips students who already purchased it.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { label: 'Engineering / VTU', count: notifData?.segmentCounts?.engineering ?? 0, cls: 'bg-blue-50 border-blue-200 text-blue-900' },
                  { label: 'BSc Nursing / RGUHS', count: notifData?.segmentCounts?.nursing ?? 0, cls: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
                  { label: 'KEA / PU Lecturer', count: notifData?.segmentCounts?.kea ?? 0, cls: 'bg-purple-50 border-purple-200 text-purple-900' },
                  { label: 'FDA / SDA Exams', count: notifData?.segmentCounts?.fda_sda ?? 0, cls: 'bg-amber-50 border-amber-200 text-amber-900' },
                  { label: 'General / Others', count: notifData?.segmentCounts?.others ?? 0, cls: 'bg-white border-slate-200 text-slate-800' },
                ].map((seg) => (
                  <div key={seg.label} className={`rounded-lg border px-3 py-2 ${seg.cls}`}>
                    <p className="text-[11px] font-medium opacity-80">{seg.label}</p>
                    <p className="text-lg font-bold">{seg.count}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Rendered Official Product Email Template Preview (Matches VTU Campaign Style) */}
            {showEmailPreview && notifData?.preview && (
              <div className="border border-blue-200 rounded-xl overflow-hidden bg-white">
                <div className="bg-blue-50 px-5 py-3 border-b border-blue-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 space-y-1">
                    <div><strong>From:</strong> {notifData.preview.from}</div>
                    <div><strong>Reply-To:</strong> {notifData.preview.replyTo}</div>
                    <div><strong>Subject:</strong> {notifData.preview.subject}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-600">Preview Product:</label>
                    <select
                      value={previewProductId || notifData.preview.productId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setPreviewProductId(pid);
                        void fetchNotifications(pid);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 max-w-[260px]"
                    >
                      {(notifData.perProduct ?? []).map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.productName} (₹{p.price})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="p-4 bg-slate-100">
                  <iframe
                    title="Product Launch Email Preview"
                    srcDoc={notifData.preview.html}
                    className="w-full h-[560px] bg-white rounded-lg border border-slate-200"
                  />
                </div>
              </div>
            )}

            {/* Per-Product Launch Email Status Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#0f172a]">Category-Targeted Product Notifications (Per Product)</h4>
                  <p className="text-[11px] text-slate-500">Only sends to users whose interest matches the product category and who have not already purchased it.</p>
                </div>
                <button
                  type="button"
                  disabled={actionLoading === 'allretrytargeted'}
                  onClick={() => triggerNotificationAction('retry')}
                  className="text-xs font-semibold text-[#1e40af] hover:underline disabled:opacity-50"
                >
                  Retry All Failed
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="text-left px-4 py-3">Product</th>
                      <th className="text-left px-4 py-3">Target Category</th>
                      <th className="text-left px-4 py-3">Notification Status</th>
                      <th className="text-left px-4 py-3">Interested</th>
                      <th className="text-left px-4 py-3">Sent</th>
                      <th className="text-left px-4 py-3">Pending</th>
                      <th className="text-left px-4 py-3">Failed</th>
                      <th className="text-left px-4 py-3">Auto Repeat Schedule</th>
                      <th className="text-left px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(notifData?.perProduct ?? []).map((row) => (
                      <tr key={row.productId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-[#0f172a]">
                          {row.productName}
                          <span className="ml-2 text-slate-400 font-normal">₹{row.price}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium whitespace-nowrap">
                            {row.segmentLabel || 'General'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full font-semibold ${
                            row.status === 'Completed' ? 'bg-green-100 text-green-700' :
                            row.status === 'Sending in Progress' ? 'bg-blue-100 text-blue-700' :
                            row.status === 'Completed with Failures' ? 'bg-red-100 text-red-700' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-medium">
                          {row.targetedEligible ?? row.totalEligible}
                        </td>
                        <td className="px-4 py-3 font-semibold text-green-700">{row.sent}</td>
                        <td className="px-4 py-3 text-amber-700">{row.pending}</td>
                        <td className="px-4 py-3 text-red-600">{row.failed}</td>
                        <td className="px-4 py-3">
                          {row.isActive ? (
                            <div className="space-y-1 min-w-[155px]">
                              <div className="flex items-center gap-1.5">
                                <select
                                  disabled={actionLoading === row.productId + 'schedule'}
                                  value={row.schedule?.enabled ? String(row.schedule.intervalMinutes) : 'off'}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    if (v === 'off') {
                                      void updateProductSchedule(
                                        row.productId,
                                        false,
                                        row.schedule?.intervalMinutes ?? 1440,
                                        row.schedule?.maxRounds ?? 5
                                      );
                                    } else {
                                      void updateProductSchedule(
                                        row.productId,
                                        true,
                                        Number(v),
                                        row.schedule?.maxRounds ?? 5
                                      );
                                    }
                                  }}
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                                >
                                  <option value="off">Off (Manual)</option>
                                  <option value="20">Every 20 min</option>
                                  <option value="60">Every 1 hour</option>
                                  <option value="360">Every 6 hours</option>
                                  <option value="1440">Daily (24 hr)</option>
                                </select>
                                {row.schedule?.enabled && (
                                  <select
                                    disabled={actionLoading === row.productId + 'schedule'}
                                    value={String(row.schedule?.maxRounds ?? 5)}
                                    onChange={(e) =>
                                      void updateProductSchedule(
                                        row.productId,
                                        true,
                                        row.schedule?.intervalMinutes ?? 1440,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] text-slate-600"
                                    title="Max repeat rounds"
                                  >
                                    <option value="3">3x</option>
                                    <option value="5">5x</option>
                                    <option value="10">10x</option>
                                    <option value="0">∞</option>
                                  </select>
                                )}
                              </div>
                              {row.schedule?.enabled && row.schedule.nextRunAt && (
                                <p className="text-[10px] text-blue-700 font-medium">
                                  R{row.schedule.currentRound} · Next: {new Date(row.schedule.nextRunAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewProductId(row.productId);
                                setShowEmailPreview(true);
                                void fetchNotifications(row.productId);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1e40af] font-medium"
                            >
                              <Eye className="w-3 h-3" /> Preview
                            </button>
                            <button
                              type="button"
                              disabled={actionLoading === row.productId + 'testtargeted'}
                              onClick={() => triggerNotificationAction('test', row.productId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium disabled:opacity-50"
                            >
                              <Send className="w-3 h-3" /> Test
                            </button>
                            {row.isActive && row.sent === 0 && row.pending === 0 && (
                              <button
                                type="button"
                                disabled={actionLoading === row.productId + 'triggertargeted'}
                                onClick={() => triggerNotificationAction('trigger', row.productId, 'targeted')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1e40af] text-white font-semibold hover:bg-[#1e3a8a] disabled:opacity-50 whitespace-nowrap"
                              >
                                <Mail className="w-3 h-3" /> Notify Interested
                              </button>
                            )}
                            {row.isActive && row.sent > 0 && row.pending === 0 && (
                              <button
                                type="button"
                                disabled={actionLoading === row.productId + 'resendtargeted'}
                                onClick={() => triggerNotificationAction('resend', row.productId, 'targeted')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                              >
                                <RefreshCw className="w-3 h-3" /> Send Again
                              </button>
                            )}
                            {row.isActive && row.pending === 0 && (
                              <button
                                type="button"
                                disabled={actionLoading === row.productId + (row.sent > 0 ? 'resendall' : 'triggerall')}
                                onClick={() => {
                                  const totalAll = notifData?.totalEligibleRegisteredUsers ?? 0;
                                  if (
                                    confirm(
                                      `Send "${row.productName}" to ALL categories (~${totalAll} clean users across Engineering, Nursing, KEA, FDA/SDA, skipping existing buyers)?`
                                    )
                                  ) {
                                    void triggerNotificationAction(
                                      row.sent > 0 ? 'resend' : 'trigger',
                                      row.productId,
                                      'all'
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold disabled:opacity-50 whitespace-nowrap"
                                title="Explicit manual send to all categories for this product only"
                              >
                                <Mail className="w-3 h-3" /> All Categories
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Delivery Proof Logs */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#0f172a]">Verified Sent Email Logs (Live Database Proof)</h4>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNotifLogView('reminders')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${notifLogView === 'reminders' ? 'bg-[#1e40af] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
                  >
                    Checkout Reminders ({notifData?.checkoutReminders.recentUniqueSent.length ?? 0}+ shown)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifLogView('launch')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${notifLogView === 'launch' ? 'bg-[#1e40af] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
                  >
                    Product Launch Logs ({notifData?.recentLaunchLogs.length ?? 0})
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                {notifLogView === 'reminders' ? (
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="text-left px-4 py-2.5">Student Name</th>
                        <th className="text-left px-4 py-2.5">Email</th>
                        <th className="text-left px-4 py-2.5">Product Link Sent</th>
                        <th className="text-left px-4 py-2.5">Sent At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(notifData?.checkoutReminders.recentUniqueSent ?? []).length === 0 ? (
                        <tr><td colSpan={4} className="text-center py-8 text-slate-400">No reminder logs yet.</td></tr>
                      ) : (
                        (notifData?.checkoutReminders.recentUniqueSent ?? []).map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-medium text-[#0f172a]">{r.studentName}</td>
                            <td className="px-4 py-2.5 text-slate-600">{r.email}</td>
                            <td className="px-4 py-2.5 text-slate-700">{r.productName}</td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                              {r.sentAt ? new Date(r.sentAt).toLocaleString('en-IN') : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="text-left px-4 py-2.5">Email</th>
                        <th className="text-left px-4 py-2.5">Product</th>
                        <th className="text-left px-4 py-2.5">Round</th>
                        <th className="text-left px-4 py-2.5">Status</th>
                        <th className="text-left px-4 py-2.5">Sent At</th>
                        <th className="text-left px-4 py-2.5">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(notifData?.recentLaunchLogs ?? []).length === 0 ? (
                        <tr><td colSpan={6} className="text-center py-8 text-slate-400">No product launch logs yet — publishing a new active product triggers this automatically.</td></tr>
                      ) : (
                        (notifData?.recentLaunchLogs ?? []).map((l) => (
                          <tr key={l.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-medium text-[#0f172a]">{l.email}</td>
                            <td className="px-4 py-2.5 text-slate-700">{l.productName}</td>
                            <td className="px-4 py-2.5 text-slate-500 font-semibold">R{l.round ?? 1}</td>
                            <td className="px-4 py-2.5"><StatusBadge status={l.status} /></td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                              {l.sentAt ? new Date(l.sentAt).toLocaleString('en-IN') : '—'}
                            </td>
                            <td className="px-4 py-2.5 text-red-600 max-w-[220px] truncate">{l.lastError || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'referrals' ? (
          /* ─── Referrals & Wallets Tab ─── */
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs text-emerald-700">Total 12% Credits Earned</p>
                <p className="text-2xl font-bold text-emerald-900 mt-1">₹{referralAdminData?.summary.totalEarned ?? 0}</p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-xs text-blue-700">Credits Used on Purchases</p>
                <p className="text-2xl font-bold text-blue-900 mt-1">₹{referralAdminData?.summary.totalUsed ?? 0}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-600">Unspent Wallet Balance</p>
                <p className="text-2xl font-bold text-[#0f172a] mt-1">₹{referralAdminData?.summary.totalWalletBalance ?? 0}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-600">Paid Referral Orders</p>
                <p className="text-2xl font-bold text-[#0f172a] mt-1">{referralAdminData?.summary.totalReferrals ?? 0}</p>
              </div>
            </div>

            {/* Referrers Leaderboard */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200">
                <h4 className="text-sm font-bold text-[#0f172a]">Student Referrers &amp; Wallet Balances</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="text-left px-4 py-2.5">Student</th>
                      <th className="text-left px-4 py-2.5">Code</th>
                      <th className="text-left px-4 py-2.5">Referrals</th>
                      <th className="text-left px-4 py-2.5">Earned</th>
                      <th className="text-left px-4 py-2.5">Used</th>
                      <th className="text-left px-4 py-2.5">Available</th>
                      <th className="text-left px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(referralAdminData?.referrers ?? []).length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-8 text-slate-400">No referral activity yet.</td></tr>
                    ) : (
                      (referralAdminData?.referrers ?? []).map((r) => (
                        <tr key={r._id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-[#0f172a]">{r.name}</p>
                            <p className="text-slate-400">{r.email}</p>
                          </td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#1e40af]">{r.referralCode || '—'}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-700">{r.referralCount}</td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-700">₹{r.totalReferralEarned}</td>
                          <td className="px-4 py-2.5 text-slate-600">₹{r.totalWalletUsed}</td>
                          <td className="px-4 py-2.5 font-bold text-[#0f172a]">₹{r.walletBalance}</td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              disabled={actionLoading === r._id + 'refblock'}
                              onClick={() => void toggleReferralBlock(r._id, !r.referralBlocked)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                r.referralBlocked
                                  ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-amber-50 hover:text-amber-800'
                              }`}
                            >
                              {r.referralBlocked ? 'Blocked (Unblock)' : 'Active (Block)'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Referred Orders Log */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200">
                <h4 className="text-sm font-bold text-[#0f172a]">Paid Referral Orders</h4>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                    <tr>
                      <th className="text-left px-4 py-2.5">Buyer</th>
                      <th className="text-left px-4 py-2.5">Referrer</th>
                      <th className="text-left px-4 py-2.5">Code</th>
                      <th className="text-left px-4 py-2.5">Product</th>
                      <th className="text-left px-4 py-2.5">Cash Paid</th>
                      <th className="text-left px-4 py-2.5">12% Reward</th>
                      <th className="text-left px-4 py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(referralAdminData?.referralOrders ?? []).length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-8 text-slate-400">No paid referral orders yet.</td></tr>
                    ) : (
                      (referralAdminData?.referralOrders ?? []).map((o) => (
                        <tr key={o.orderId} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-[#0f172a]">{o.buyerName}</p>
                            <p className="text-slate-400">{o.buyerEmail}</p>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-[#0f172a]">{o.referrerName}</p>
                            <p className="text-slate-400">{o.referrerEmail}</p>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[#1e40af]">{o.referralCode}</td>
                          <td className="px-4 py-2.5 text-slate-700">{o.productName}</td>
                          <td className="px-4 py-2.5 text-slate-700">₹{o.cashAmountPaid}</td>
                          <td className="px-4 py-2.5 font-bold text-emerald-700">+₹{o.referralRewardAmount}</td>
                          <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                            {new Date(o.createdAt).toLocaleDateString('en-IN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* ─── Orders Table ─── */
          <div className="overflow-x-auto">
            {orders.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No orders yet.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {['Student', 'Google Email', 'Product', 'Payment', 'Drive Access', 'Date', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map(o => (
                    <tr key={o._id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <p className="font-medium text-[#0f172a]">{o.studentName}</p>
                        <p className="text-xs text-slate-400">{o.studentEmail}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600 text-xs">{o.googleEmail}</td>
                      <td className="px-5 py-4 text-slate-700 whitespace-nowrap">{o.productId?.name ?? '—'}</td>
                      <td className="px-5 py-4"><StatusBadge status={o.paymentStatus} /></td>
                      <td className="px-5 py-4"><StatusBadge status={o.accessStatus} /></td>
                      <td className="px-5 py-4 text-slate-400 text-xs whitespace-nowrap">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setSelectedOrder(o)} className="text-[#1e40af] text-xs flex items-center gap-1 hover:underline">
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                          {o.paymentStatus === 'paid' && o.accessStatus !== 'granted' && (
                            <button
                              disabled={actionLoading === o._id + 'retry'}
                              onClick={() => orderAction(o._id, 'retry')}
                              className="text-green-600 text-xs flex items-center gap-1 hover:underline disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Retry
                            </button>
                          )}
                          {o.accessStatus === 'granted' && (
                            <button
                              disabled={actionLoading === o._id + 'revoke'}
                              onClick={() => orderAction(o._id, 'revoke')}
                              className="text-red-500 text-xs flex items-center gap-1 hover:underline disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Product Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-[#0f172a] mb-6">{editingProduct ? 'Edit Product' : 'Add Notes Product'}</h3>
            {productFormError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {productFormError}
              </div>
            )}
            <div className="space-y-4">
              {[
                { id: 'name', label: 'Subject / Product Name', placeholder: 'e.g. VTU 5th Semester Notes' },
                { id: 'description', label: 'Description', placeholder: 'Complete study materials for all modules.' },
                { id: 'price', label: 'Price (₹)', placeholder: '199', type: 'number' },
                { id: 'imageUrl', label: 'Product Image URL (optional)', placeholder: 'https://eduyodha.com/eduyodha-logo.jpg' },
                { id: 'features', label: 'Key Features (optional, comma-separated)', placeholder: 'All 5 Modules PDF, Solved PYQs, Instant Drive Access' },
                { id: 'googleDriveFolderId', label: 'Google Drive Folder ID', placeholder: 'Paste the Folder ID from Google Drive URL' },
              ].map(f => (
                <div key={f.id}>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{f.label}</label>
                  <input
                    type={f.type ?? 'text'}
                    value={productForm[f.id as keyof typeof productForm] as string}
                    onChange={e => setProductForm(prev => ({ ...prev, [f.id]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                  />
                  {f.id === 'googleDriveFolderId' && (
                    <p className="text-xs text-slate-400 mt-1">
                      Found in the Drive URL: drive.google.com/drive/folders/<strong>FOLDER_ID</strong>
                    </p>
                  )}
                </div>
              ))}
              {/* Auto-Batch / Unlimited Buyers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Backup Folder IDs (optional)</label>
                  <input
                    type="text"
                    value={productForm.backupFolderIds}
                    onChange={e => setProductForm(prev => ({ ...prev, backupFolderIds: e.target.value }))}
                    placeholder="Comma-separated Drive Folder IDs (auto-added at 450)"
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Max / Folder</label>
                  <input
                    type="number"
                    min={10}
                    max={550}
                    value={productForm.maxUsersPerFolder}
                    onChange={e => setProductForm(prev => ({ ...prev, maxUsersPerFolder: e.target.value }))}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                  />
                </div>
              </div>
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                ⚡ Auto-clones the Drive folder into Batch 2, Batch 3… automatically whenever a folder hits {productForm.maxUsersPerFolder || 450} buyers.
              </p>
              {/* Category dropdown */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={productForm.category}
                  onChange={e => {
                    const nextCat = e.target.value as NotesCategory;
                    setProductForm(prev => ({
                      ...prev,
                      category: nextCat,
                      scheme: nextCat === 'engineering' ? prev.scheme : '',
                      semester: nextCat === 'engineering' ? prev.semester : '',
                    }));
                  }}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                >
                  {NOTES_CATEGORIES.map((cat) => (
                    <option key={cat.key} value={cat.key}>
                      {cat.adminLabel}
                    </option>
                  ))}
                </select>
              </div>
              {productForm.category === 'engineering' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Engineering Scheme</label>
                    <select
                      value={productForm.scheme}
                      onChange={e => setProductForm(prev => ({ ...prev, scheme: e.target.value }))}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                    >
                      <option value="">All / Not Specified</option>
                      {ENGINEERING_SCHEMES.map((s) => (
                        <option key={s} value={s}>{s} Scheme</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                    <select
                      value={productForm.semester}
                      onChange={e => setProductForm(prev => ({ ...prev, semester: e.target.value }))}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                    >
                      <option value="">All / Not Specified</option>
                      <optgroup label="Odd Semesters (Primary)">
                        {ENGINEERING_ODD_SEMESTERS.map((sem) => (
                          <option key={sem} value={sem}>{formatSemesterLabel(sem)}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Even Semesters">
                        {ENGINEERING_ALL_SEMESTERS.filter((s) => !ENGINEERING_ODD_SEMESTERS.includes(s as '1' | '3' | '5' | '7')).map((sem) => (
                          <option key={sem} value={sem}>{formatSemesterLabel(sem)}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>
              )}
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.isActive}
                  onChange={e => setProductForm(prev => ({ ...prev, isActive: e.target.checked }))}
                  className="w-4 h-4 text-[#1e40af] rounded"
                />
                <span className="text-sm font-medium text-slate-700">Active (visible &amp; auto-email registered students on publish)</span>
              </label>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowForm(false)} className="flex-1 border border-slate-300 text-slate-600 py-2.5 rounded-xl text-sm font-semibold">Cancel</button>
              <button onClick={saveProduct} className="flex-1 bg-[#1e40af] text-white py-2.5 rounded-xl text-sm font-bold hover:bg-[#1e3a8a] transition-colors">
                {editingProduct ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4" onClick={() => setSelectedOrder(null)}>
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-[#0f172a] mb-5">Order Details</h3>
            <div className="space-y-3 text-sm mb-6">
              {[
                ['Student', selectedOrder.studentName],
                ['Email', selectedOrder.studentEmail],
                ['Google Email', selectedOrder.googleEmail],
                ['Mobile', selectedOrder.mobileNumber || '—'],
                ['Product', selectedOrder.productId?.name ?? '—'],
                ['Price', `₹${selectedOrder.productId?.price ?? '—'}`],
                ['Razorpay Order ID', selectedOrder.razorpayOrderId],
                ['Payment ID', selectedOrder.razorpayPaymentId || '—'],
                ['Date', new Date(selectedOrder.createdAt).toLocaleString('en-IN')],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <span className="text-slate-400 font-medium shrink-0">{k}</span>
                  <span className="text-[#0f172a] text-right font-mono text-xs break-all">{v}</span>
                </div>
              ))}
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Payment Status</span>
                <StatusBadge status={selectedOrder.paymentStatus} />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Drive Access</span>
                <StatusBadge status={selectedOrder.accessStatus} />
              </div>
            </div>

            {selectedOrder.accessStatus === 'granted' && (selectedOrder.driveFolderId || selectedOrder.productId?.googleDriveFolderId) && (
              <a
                href={`https://drive.google.com/drive/folders/${selectedOrder.driveFolderId || selectedOrder.productId.googleDriveFolderId}`}
                target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-[#1e40af] hover:underline mb-4"
              >
                <ExternalLink className="w-4 h-4" /> Open Drive Folder
              </a>
            )}

            <div className="flex gap-3">
              {selectedOrder.paymentStatus === 'paid' && selectedOrder.accessStatus !== 'granted' && (
                <button
                  disabled={!!actionLoading}
                  onClick={() => orderAction(selectedOrder._id, 'retry')}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-xl text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> Retry Drive Access
                </button>
              )}
              {selectedOrder.accessStatus === 'granted' && (
                <button
                  disabled={!!actionLoading}
                  onClick={() => orderAction(selectedOrder._id, 'revoke')}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <XCircle className="w-4 h-4" /> Revoke Access
                </button>
              )}
              <button onClick={() => setSelectedOrder(null)} className="flex-1 border border-slate-300 text-slate-600 py-2.5 rounded-xl text-sm font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
