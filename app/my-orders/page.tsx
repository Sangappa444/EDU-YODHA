'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookOpen, ExternalLink, Search, Package, AlertCircle, CheckCircle2, Clock, Printer } from 'lucide-react';

interface Order {
  orderId: string;
  razorpayPaymentId: string;
  productName: string;
  description: string;
  price: number;
  category: string;
  accessStatus: string;
  lastError?: string;
  driveFolderUrl: string | null;
  googleEmail: string;
  studentName: string;
  studentEmail: string;
  mobileNumber: string;
  purchasedAt: string;
}

export default function MyOrdersPage() {
  const [email, setEmail] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [expandedReceipt, setExpandedReceipt] = useState<string | null>(null);
  const [fixEmails, setFixEmails] = useState<Record<string, string>>({});
  const [fixingOrderId, setFixingOrderId] = useState<string | null>(null);
  const [fixFeedback, setFixFeedback] = useState<Record<string, string>>({});

  async function handleFixGoogleEmail(order: Order) {
    const newGoogleEmail = (fixEmails[order.orderId] ?? order.googleEmail).trim();
    if (!newGoogleEmail) return;
    setFixingOrderId(order.orderId);
    setFixFeedback((prev) => ({ ...prev, [order.orderId]: '' }));
    try {
      const res = await fetch('/api/notes/update-google-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.orderId,
          lookupEmail: email.trim(),
          newGoogleEmail,
        }),
      });
      const data = await res.json() as {
        success: boolean;
        accessStatus?: string;
        driveFolderUrl?: string | null;
        googleEmail?: string;
        error?: string;
      };
      if (data.success && data.accessStatus === 'granted') {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderId === order.orderId
              ? {
                  ...o,
                  accessStatus: 'granted',
                  googleEmail: data.googleEmail ?? newGoogleEmail,
                  driveFolderUrl: data.driveFolderUrl ?? o.driveFolderUrl,
                  lastError: '',
                }
              : o
          )
        );
      } else {
        setFixFeedback((prev) => ({
          ...prev,
          [order.orderId]: data.error || 'Could not grant access yet. Check that this is a valid @gmail.com email.',
        }));
      }
    } catch {
      setFixFeedback((prev) => ({
        ...prev,
        [order.orderId]: 'Network error while unlocking access. Please try again.',
      }));
    } finally {
      setFixingOrderId(null);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    setOrders([]);
    setSearched(false);
    try {
      const res = await fetch('/api/notes/my-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json() as { success: boolean; orders?: Order[]; error?: string };
      if (data.success && data.orders) {
        setOrders(data.orders);
      } else {
        setError(data.error || 'No orders found for this email.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(dateStr: string) {
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  function handlePrint(order: Order) {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - EDU YODHA</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 600px; margin: 40px auto; padding: 20px; color: #0f172a; }
          .header { text-align: center; border-bottom: 2px solid #1e40af; padding-bottom: 20px; margin-bottom: 24px; }
          .header h1 { color: #1e40af; font-size: 24px; margin: 0 0 4px; }
          .header p { color: #64748b; font-size: 13px; margin: 0; }
          .badge { display: inline-block; background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: 600; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          tr { border-bottom: 1px solid #e2e8f0; }
          td { padding: 10px 4px; font-size: 14px; }
          td:first-child { color: #64748b; width: 40%; }
          td:last-child { font-weight: 600; }
          .total-row td { font-size: 16px; color: #1e40af; font-weight: 700; border-top: 2px solid #1e40af; }
          .footer { text-align: center; color: #94a3b8; font-size: 11px; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="header">
          <img src="https://eduyodha.com/eduyodha-logo.jpg" alt="EDU YODHA LLP" width="64" style="display:block;margin:0 auto 10px;border-radius:10px;" />
          <h1>EDU YODHA LLP</h1>
          <p>Innov8, Prestige Tech Platina, Bengaluru, Karnataka, India</p>
          <p>eduyodha1@gmail.com | www.eduyodha.com</p>
        </div>
        <div style="text-align:center;">
          <div class="badge">✅ Payment Receipt</div>
        </div>
        <table>
          <tr><td>Receipt For</td><td>${order.studentName}</td></tr>
          <tr><td>Email</td><td>${order.studentEmail}</td></tr>
          <tr><td>Google Drive Email</td><td>${order.googleEmail}</td></tr>
          ${order.mobileNumber ? `<tr><td>Mobile</td><td>${order.mobileNumber}</td></tr>` : ''}
          <tr><td>Product</td><td>${order.productName}</td></tr>
          <tr><td>Payment ID</td><td>${order.razorpayPaymentId}</td></tr>
          <tr><td>Order ID</td><td>${order.orderId}</td></tr>
          <tr><td>Date & Time</td><td>${formatDateTime(order.purchasedAt)}</td></tr>
          <tr><td>Access Status</td><td>${order.accessStatus === 'granted' ? '✅ Granted' : '⏳ Processing'}</td></tr>
          <tr class="total-row"><td>Amount Paid</td><td>₹${order.price}/-</td></tr>
        </table>
        <div class="footer">
          <p>Thank you for purchasing from EDU YODHA LLP.</p>
          <p>This is a computer-generated receipt. For support: eduyodha1@gmail.com</p>
        </div>
      </body>
      </html>
    `);
    win.document.close();
    win.print();
  }

  return (
    <main className="min-h-screen bg-white dark:bg-[#050816]">
      {/* Header */}
      <section className="bg-gradient-to-br from-[#0f172a] via-[#111c3a] to-[#172554] dark:from-[#050816] dark:via-[#0a122e] dark:to-[#0f172a] py-16 px-4 text-center">
        <div className="max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-[#1e40af]/20 text-[#60a5fa] text-sm px-4 py-1.5 rounded-full mb-5">
            <Package className="w-4 h-4" /> My Purchased Notes
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">My Orders</h1>
          <p className="text-slate-300 text-base">
            Enter your email to access your purchased study materials and receipts.
          </p>
        </div>
      </section>

      {/* Search Box */}
      <section className="py-10 px-4 bg-slate-50 dark:bg-[#070b19] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-xl mx-auto">
          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email (payment or Google Drive email)"
              required
              className="flex-1 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#1e40af] dark:focus:border-cyan-400 focus:ring-2 focus:ring-[#1e40af]/20 text-sm bg-white dark:bg-[#0b1120]"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#1e40af] hover:bg-[#1e3a8a] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors text-sm whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              {loading ? 'Searching…' : 'Find My Orders'}
            </button>
          </form>
          <p className="text-slate-400 text-xs mt-2 text-center">
            💡 Use the same email you entered at checkout, or your Google Drive email
          </p>
        </div>
      </section>

      {/* Results */}
      <section className="py-10 px-4">
        <div className="max-w-3xl mx-auto">

          {/* Error */}
          {searched && error && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-5 mb-6">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-red-700 font-medium text-sm">{error}</p>
                <p className="text-red-500 text-xs mt-1">
                  Try your Google Drive email or contact{' '}
                  <a href="mailto:eduyodha1@gmail.com" className="underline">eduyodha1@gmail.com</a>
                </p>
              </div>
            </div>
          )}

          {/* Orders */}
          {orders.length > 0 && (
            <div>
              <p className="text-slate-500 text-sm mb-5">
                Found <span className="font-semibold text-slate-700">{orders.length}</span> order{orders.length > 1 ? 's' : ''} for <span className="text-[#1e40af] font-medium">{email}</span>
              </p>
              <div className="space-y-5">
                {orders.map((order) => (
                  <div key={order.orderId} className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm hover:shadow-md transition-all overflow-hidden">

                    {/* Order Card Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-5">
                      <div className="flex-shrink-0 w-11 h-11 rounded-xl bg-[#1e40af]/10 flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-[#1e40af]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap gap-2 mb-1">
                          {order.accessStatus === 'granted' ? (
                            <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full font-medium">
                              <CheckCircle2 className="w-3 h-3" /> Access Granted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
                              <Clock className="w-3 h-3" /> Processing
                            </span>
                          )}
                        </div>
                        <h3 className="text-[#0f172a] dark:text-white font-semibold text-sm leading-snug line-clamp-2">{order.productName}</h3>
                        <p className="text-slate-400 text-xs mt-1">📅 {formatDate(order.purchasedAt)} · ₹{order.price}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {order.driveFolderUrl && (
                          <a
                            href={order.driveFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white font-semibold rounded-xl transition-colors text-xs"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Open Notes
                          </a>
                        )}
                        <button
                          onClick={() => setExpandedReceipt(expandedReceipt === order.orderId ? null : order.orderId)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 hover:border-[#1e40af] hover:text-[#1e40af] text-slate-600 font-medium rounded-xl transition-colors text-xs"
                        >
                          🧾 {expandedReceipt === order.orderId ? 'Hide Receipt' : 'View Receipt'}
                        </button>
                      </div>
                    </div>

                    {/* Self-serve recovery banner if payment is confirmed but Drive access hasn't been granted yet */}
                    {order.accessStatus !== 'granted' && (
                      <div className="border-t border-amber-200 bg-amber-50 p-4">
                        <p className="text-xs font-semibold text-amber-900 mb-1">
                          ⚠️ Google Drive access is still pending for <span className="font-mono">{order.googleEmail}</span>
                        </p>
                        <p className="text-xs text-amber-800 mb-3">
                          {order.lastError
                            ? 'Check or update your @gmail.com email below and click Unlock Notes to grant access right now:'
                            : 'Confirm your @gmail.com address below and click Unlock Notes for instant access:'}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="email"
                            value={fixEmails[order.orderId] ?? order.googleEmail}
                            onChange={(e) => setFixEmails((prev) => ({ ...prev, [order.orderId]: e.target.value }))}
                            placeholder="your.name@gmail.com"
                            className="flex-1 px-3 py-2 text-xs rounded-lg border border-amber-300 bg-white text-slate-800 focus:outline-none focus:border-[#1e40af]"
                          />
                          <button
                            type="button"
                            disabled={fixingOrderId === order.orderId}
                            onClick={() => handleFixGoogleEmail(order)}
                            className="px-4 py-2 bg-[#1e40af] hover:bg-[#1e3a8a] disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                          >
                            {fixingOrderId === order.orderId ? 'Unlocking…' : 'Unlock Notes Now'}
                          </button>
                        </div>
                        {fixFeedback[order.orderId] && (
                          <p className="text-xs text-red-600 mt-2">{fixFeedback[order.orderId]}</p>
                        )}
                      </div>
                    )}

                    {/* Expandable Receipt */}
                    {expandedReceipt === order.orderId && (
                      <div className="border-t border-slate-100 bg-slate-50 p-5">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-sm font-bold text-[#0f172a]">🧾 Payment Receipt</h4>
                          <button
                            onClick={() => handlePrint(order)}
                            className="inline-flex items-center gap-1.5 text-xs text-[#1e40af] hover:underline font-medium"
                          >
                            <Printer className="w-3.5 h-3.5" /> Print Receipt
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                          {[
                            { label: 'Student Name', value: order.studentName },
                            { label: 'Email', value: order.studentEmail },
                            { label: 'Google Drive Email', value: order.googleEmail },
                            { label: 'Mobile', value: order.mobileNumber || '—' },
                            { label: 'Product', value: order.productName, full: true },
                            { label: 'Payment ID', value: order.razorpayPaymentId, mono: true },
                            { label: 'Order ID', value: order.orderId, mono: true },
                            { label: 'Date & Time', value: formatDateTime(order.purchasedAt) },
                            { label: 'Access Status', value: order.accessStatus === 'granted' ? '✅ Granted' : '⏳ Processing' },
                          ].map(row => (
                            <div key={row.label} className={row.full ? 'sm:col-span-2' : ''}>
                              <p className="text-xs text-slate-400 mb-0.5">{row.label}</p>
                              <p className={`text-slate-700 font-medium text-xs break-all ${row.mono ? 'font-mono' : ''}`}>{row.value}</p>
                            </div>
                          ))}
                        </div>
                        {/* Total */}
                        <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between">
                          <span className="text-sm text-slate-500 font-medium">Total Amount Paid</span>
                          <span className="text-lg font-bold text-[#1e40af]">₹{order.price}/-</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-3 text-center">
                          Computer-generated receipt · EDU YODHA LLP · eduyodha1@gmail.com
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-xl p-4">
                <AlertCircle className="w-4 h-4 text-[#1e40af] flex-shrink-0 mt-0.5" />
                <p className="text-slate-600 text-xs">
                  Notes are <strong>view-only</strong> on Google Drive (download restricted). Can&apos;t access?{' '}
                  <a href="mailto:eduyodha1@gmail.com" className="text-[#1e40af] font-medium hover:underline">eduyodha1@gmail.com</a>
                </p>
              </div>
            </div>
          )}

          {/* Empty state */}
          {!searched && !loading && (
            <div className="text-center py-16 text-slate-400">
              <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Your purchased notes will appear here</p>
            </div>
          )}

          <div className="text-center mt-10">
            <Link href="/notes" className="text-sm text-[#1e40af] hover:underline">
              ← Back to Study Notes
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
