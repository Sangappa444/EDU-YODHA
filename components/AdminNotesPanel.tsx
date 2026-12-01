'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Plus, Edit2, Trash2, RefreshCw, CheckCircle2,
  XCircle, AlertCircle, Eye, ExternalLink, Search, Download, Copy, Check
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

type NotesCategory = 'engineering' | 'kea' | 'others';

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  googleDriveFolderId: string;
  backupFolderIds?: string[];
  maxUsersPerFolder?: number;
  grantedCount?: number;
  isActive: boolean;
  category: NotesCategory;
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
  const [tab, setTab] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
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
    googleDriveFolderId: '',
    backupFolderIds: '',
    maxUsersPerFolder: '450',
    isActive: true,
    category: 'others' as NotesCategory,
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

  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchProducts(), fetchOrders()]);
    setLoading(false);
  }, [fetchProducts, fetchOrders]);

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
    setProductForm({ name: '', description: '', price: '', googleDriveFolderId: '', backupFolderIds: '', maxUsersPerFolder: '450', isActive: true, category: 'others' });
    await fetchProducts();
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
                onClick={() => { setShowForm(true); setEditingProduct(null); setProductForm({ name: '', description: '', price: '', googleDriveFolderId: '', backupFolderIds: '', maxUsersPerFolder: '450', isActive: true, category: 'others' }); }}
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
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${
                          p.category === 'engineering' ? 'bg-blue-100 text-blue-700' :
                          p.category === 'kea' ? 'bg-purple-100 text-purple-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {p.category === 'engineering' ? '🎓 Engineering' : p.category === 'kea' ? '📋 KEA Exams' : '📁 Others'}
                        </span>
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
                                googleDriveFolderId: p.googleDriveFolderId,
                                backupFolderIds: (p.backupFolderIds ?? []).join(', '),
                                maxUsersPerFolder: String(p.maxUsersPerFolder || 450),
                                isActive: p.isActive,
                                category: p.category ?? 'others',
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
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-[#0f172a] mb-6">{editingProduct ? 'Edit Product' : 'Add Notes Product'}</h3>
            {productFormError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {productFormError}
              </div>
            )}
            <div className="space-y-4">
              {[
                { id: 'name', label: 'Subject / Product Name', placeholder: 'e.g. Parallel Computing' },
                { id: 'description', label: 'Description', placeholder: 'Short description of the subject' },
                { id: 'price', label: 'Price (₹)', placeholder: '99', type: 'number' },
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
                  onChange={e => setProductForm(prev => ({ ...prev, category: e.target.value as NotesCategory }))}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
                >
                  <option value="engineering">🎓 Engineering EDU YODHA Notes</option>
                  <option value="kea">📋 KEA Exams</option>
                  <option value="others">📁 Others</option>
                </select>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.isActive}
                  onChange={e => setProductForm(prev => ({ ...prev, isActive: e.target.checked }))}
                  className="w-4 h-4 text-[#1e40af] rounded"
                />
                <span className="text-sm font-medium text-slate-700">Active (visible to students)</span>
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
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl" onClick={e => e.stopPropagation()}>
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
