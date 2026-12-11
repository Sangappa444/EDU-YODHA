'use client';

import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, ShoppingCart, CheckCircle2, AlertCircle, Loader2, ExternalLink, RefreshCw, GraduationCap, FileText, FolderOpen, Share2, Check } from 'lucide-react';
import { checkEmail } from '@/lib/emailValidation';

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  category: 'engineering' | 'kea' | 'others';
}

type Step = 'browse' | 'checkout' | 'processing' | 'success' | 'pending-access' | 'error';

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  modal?: { ondismiss: () => void };
}

type RazorpayConstructor = new (options: RazorpayOptions) => { open(): void };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getRazorpay = (): RazorpayConstructor => (window as any).Razorpay as RazorpayConstructor;

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export default function NotesPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [step, setStep] = useState<Step>('browse');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [form, setForm] = useState({ studentName: '', studentEmail: '', googleEmail: '', mobileNumber: '' });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [driveFolderUrl, setDriveFolderUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | 'engineering' | 'kea' | 'others'>('all');
  const [copiedProductId, setCopiedProductId] = useState('');
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);
  const productRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const topRef = useRef<HTMLDivElement | null>(null);

  function focusProduct(product: Product) {
    setFocusedProductId(product._id);
    setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  function clearFocus() {
    setFocusedProductId(null);
    // remove ?product= from URL without reload
    window.history.replaceState({}, '', '/notes');
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pid = params.get('product');
    if (pid) setFocusedProductId(pid);

    fetch('/api/notes/products')
      .then(r => r.json())
      .then((d: { products: Product[] }) => setProducts(d.products ?? []))
      .catch(() => setProducts([]))
      .finally(() => setLoadingProducts(false));
  }, []);

  function validateForm() {
    const errors: Record<string, string> = {};
    if (!form.studentName.trim()) errors.studentName = 'Full name is required.';
    const receiptCheck = checkEmail(form.studentEmail, { requireGoogle: false });
    if (!receiptCheck.valid) {
      errors.studentEmail = receiptCheck.error ?? 'Valid email required.';
    }
    const googleCheck = checkEmail(form.googleEmail, { requireGoogle: true });
    if (!googleCheck.valid) {
      errors.googleEmail = googleCheck.error ?? 'Valid Google account email required.';
    }
    return errors;
  }

  async function handleProceedToCheckout(product: Product) {
    setSelectedProduct(product);
    setStep('checkout');
    setForm({ studentName: '', studentEmail: '', googleEmail: '', mobileNumber: '' });
    setFormErrors({});
  }

  async function loadRazorpay(): Promise<boolean> {
    if (typeof window !== 'undefined' && getRazorpay()) return true;
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handlePay() {
    const errors = validateForm();
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return; }
    if (!selectedProduct) return;

    setSubmitting(true);
    setFormErrors({});

    try {
      // Create order on backend
      const res = await fetch('/api/notes/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct._id,
          studentName: form.studentName,
          studentEmail: form.studentEmail,
          googleEmail: form.googleEmail,
          mobileNumber: form.mobileNumber,
        }),
      });
      const data = await res.json() as {
        success: boolean; error?: string;
        orderId?: string; razorpayOrderId?: string;
        amount?: number; productName?: string; keyId?: string;
      };

      if (!data.success || !data.razorpayOrderId) {
        setErrorMsg(data.error ?? 'Failed to create order.');
        setStep('error');
        return;
      }

      // Keep normalized emails in state for receipt/success display
      setForm(prev => ({
        ...prev,
        studentEmail: prev.studentEmail.trim().toLowerCase(),
        googleEmail: prev.googleEmail.trim().toLowerCase(),
      }));

      setOrderId(data.orderId ?? '');

      // Load & open Razorpay
      const loaded = await loadRazorpay();
      if (!loaded) {
        setErrorMsg('Failed to load payment gateway. Please refresh and try again.');
        setStep('error');
        return;
      }

      const RazorpayClass = getRazorpay();
      const rzp = new RazorpayClass({
        key: data.keyId ?? '',
        amount: (data.amount ?? 0) * 100,
        currency: 'INR',
        name: 'EDU YODHA LLP',
        description: data.productName ?? '',
        order_id: data.razorpayOrderId,
        handler: async (response) => {
          setStep('processing');
          await handleVerify(response, data.orderId ?? '');
        },
        prefill: {
          name: form.studentName,
          email: form.studentEmail,
          contact: form.mobileNumber,
        },
        theme: { color: '#1e40af' },
        modal: { ondismiss: () => setSubmitting(false) },
      });
      rzp.open();
    } catch {
      setErrorMsg('Something went wrong. Please try again.');
      setStep('error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(response: RazorpayResponse, oid: string) {
    setOrderId(oid);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch('/api/notes/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpayPaymentId: response.razorpay_payment_id,
            razorpayOrderId: response.razorpay_order_id,
            razorpaySignature: response.razorpay_signature,
          }),
        });
        const data = await res.json() as {
          success: boolean; accessStatus?: string;
          driveFolderUrl?: string | null; error?: string;
        };

        if (data.success && data.accessStatus === 'granted' && data.driveFolderUrl) {
          setDriveFolderUrl(data.driveFolderUrl);
          setStep('success');
          return;
        }
        if (data.success && data.accessStatus !== 'granted') {
          setStep('pending-access');
          return;
        }
        // Signature or order validation error
        setErrorMsg(data.error ?? 'Payment verification failed.');
        setStep('error');
        return;
      } catch {
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }
    // Network drop during redirect/verify: hand off to auto-polling recovery instead of error screen
    setStep('pending-access');
  }

  // Auto-poll Drive access every 3s while on pending-access screen (up to 90s)
  useEffect(() => {
    if (step !== 'pending-access' || !orderId) return;
    let cancelled = false;
    let ticks = 0;
    const poll = async () => {
      if (cancelled || ticks >= 30) return;
      ticks++;
      try {
        const res = await fetch(`/api/notes/order-status?orderId=${orderId}`);
        const data = await res.json() as { accessStatus?: string; driveFolderUrl?: string | null };
        if (!cancelled && data.accessStatus === 'granted' && data.driveFolderUrl) {
          setDriveFolderUrl(data.driveFolderUrl);
          setStep('success');
        }
      } catch { /* retry next tick */ }
    };
    const timer = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [step, orderId]);

  async function checkAccessStatus() {
    if (!orderId) return;
    setCheckingStatus(true);
    try {
      const res = await fetch(`/api/notes/order-status?orderId=${orderId}`);
      const data = await res.json() as { accessStatus: string; driveFolderUrl?: string | null };
      if (data.accessStatus === 'granted' && data.driveFolderUrl) {
        setDriveFolderUrl(data.driveFolderUrl);
        setStep('success');
      }
    } catch { /* ignore */ }
    finally { setCheckingStatus(false); }
  }

  // ─── RENDER ────────────────────────────────────────────────────────────────

  if (step === 'processing') return (
    <main className="min-h-screen bg-white dark:bg-[#050816] flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <Loader2 className="w-14 h-14 text-[#1e40af] dark:text-cyan-400 animate-spin mx-auto mb-6" />
        <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-2">Processing Payment…</h2>
        <p className="text-slate-500 dark:text-slate-400">Please wait while we verify your payment and set up your access.</p>
      </div>
    </main>
  );

  if (step === 'success') return (
    <main className="min-h-screen bg-white dark:bg-[#050816] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-emerald-500/15 flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-3xl font-bold text-[#0f172a] dark:text-white mb-3">Your Notes Are Ready!</h2>
        <p className="text-slate-500 dark:text-slate-300 mb-2">
          <strong className="dark:text-white">{selectedProduct?.name}</strong> access has been granted to:
        </p>
        <p className="text-[#1e40af] dark:text-cyan-400 font-semibold mb-6">{form.googleEmail}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          An email with instructions has been sent to <strong className="dark:text-white">{form.studentEmail}</strong>.
        </p>
        <a
          href={driveFolderUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white font-bold px-8 py-4 rounded-xl transition-colors text-lg shadow-lg"
        >
          <ExternalLink className="w-5 h-5" />
          Open Google Drive Notes
        </a>
        <p className="text-xs text-slate-400 mt-4">
          Sign in with <strong>{form.googleEmail}</strong> to view the materials.
        </p>
        <button
          onClick={() => { setStep('browse'); setSelectedProduct(null); }}
          className="mt-6 text-sm text-slate-500 hover:text-slate-700 underline"
        >
          Buy more subjects
        </button>
        <a href="/my-orders" className="mt-2 block text-sm text-[#1e40af] hover:underline">
          📦 View all my orders
        </a>
      </div>
    </main>
  );

  if (step === 'pending-access') return (
    <main className="min-h-screen bg-white dark:bg-[#050816] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-[#1e40af] dark:text-cyan-400" />
        </div>
        <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-3">Payment Successful!</h2>
        <p className="text-slate-500 dark:text-slate-300 mb-6">Your study materials are being prepared and checked automatically every few seconds…</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={checkAccessStatus}
            disabled={checkingStatus}
            className="inline-flex items-center justify-center gap-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white font-semibold px-6 py-3 rounded-xl transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${checkingStatus ? 'animate-spin' : ''}`} />
            {checkingStatus ? 'Checking…' : 'Check Access Status'}
          </button>
          <a
            href="/my-orders"
            className="inline-flex items-center justify-center gap-2 border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Open My Orders
          </a>
        </div>
        <p className="text-xs text-slate-400 mt-4">
          If access is not granted within 5 minutes, please contact us at eduyodha1@gmail.com with your payment ID.
        </p>
      </div>
    </main>
  );

  if (step === 'error') return (
    <main className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-6">
          <AlertCircle className="w-10 h-10 text-red-600" />
        </div>
        <h2 className="text-2xl font-bold text-[#0f172a] mb-3">Something Went Wrong</h2>
        <p className="text-slate-500 mb-6">{errorMsg}</p>
        <button onClick={() => setStep('browse')} className="bg-[#1e40af] text-white px-6 py-3 rounded-xl font-semibold">
          Try Again
        </button>
      </div>
    </main>
  );

  // ─── CHECKOUT STEP ─────────────────────────────────────────────────────────
  if (step === 'checkout' && selectedProduct) return (
    <main className="min-h-screen bg-white dark:bg-[#050816]">
      <section className="bg-gradient-to-br from-[#0f172a] via-[#111c3a] to-[#172554] py-16 px-4 text-center">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Complete Your Purchase</h1>
          <p className="text-slate-300">You are purchasing: <span className="text-cyan-300 font-semibold">{selectedProduct.name}</span></p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="max-w-lg mx-auto">
          {/* Product Summary */}
          <div className="bg-slate-50 dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 mb-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-[#0f172a] dark:text-white text-lg">{selectedProduct.name}</p>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">{selectedProduct.description}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#1e40af] dark:text-cyan-400">₹{selectedProduct.price}</p>
              </div>
            </div>
          </div>

          {/* Important Notice */}
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 mb-6 flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800 dark:text-amber-200">
              <strong>Important:</strong> Please enter the correct Google account email. Your purchased study materials will automatically be shared with this account after successful payment.
            </p>
          </div>

          {/* Form */}
          <div className="space-y-5">
            {[
              { id: 'studentName', label: 'Full Name', type: 'text', placeholder: 'Your full name', required: true },
              { id: 'studentEmail', label: 'Your Email (for receipt)', type: 'email', placeholder: 'you@gmail.com', required: true },
              { id: 'googleEmail', label: 'Google Account Email (for Drive access)', type: 'email', placeholder: 'your.name@gmail.com', required: true },
              { id: 'mobileNumber', label: 'Mobile Number (optional)', type: 'tel', placeholder: '+91 XXXXX XXXXX', required: false },
            ].map(field => {
              const val = form[field.id as keyof typeof form];
              const liveEmailCheck =
                (field.id === 'googleEmail' || field.id === 'studentEmail') && val.includes('@')
                  ? checkEmail(val, { requireGoogle: field.id === 'googleEmail' })
                  : null;
              return (
              <div key={field.id}>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <input
                  type={field.type}
                  value={val}
                  onChange={e => {
                    const nextVal = e.target.value;
                    setForm(prev => ({ ...prev, [field.id]: nextVal }));
                    if (formErrors[field.id]) {
                      setFormErrors(prev => ({ ...prev, [field.id]: '' }));
                    }
                  }}
                  placeholder={field.placeholder}
                  className={`w-full border rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white bg-white dark:bg-[#0b1120] focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30 dark:focus:ring-cyan-400/30 ${
                    formErrors[field.id] ? 'border-red-400 bg-red-50 dark:bg-red-950/30' : 'border-slate-300 dark:border-slate-700'
                  }`}
                />
                {liveEmailCheck?.suggestion && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-1.5 flex items-center justify-between gap-2">
                    <span>Did you mean <strong>{liveEmailCheck.suggestion}</strong>?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setForm(prev => ({ ...prev, [field.id]: liveEmailCheck.suggestion! }));
                        setFormErrors(prev => ({ ...prev, [field.id]: '' }));
                      }}
                      className="text-[#1e40af] font-bold underline whitespace-nowrap"
                    >
                      Fix it
                    </button>
                  </p>
                )}
                {formErrors[field.id] && !liveEmailCheck?.suggestion && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors[field.id]}
                  </p>
                )}
                {field.id === 'googleEmail' && (
                  <p className="text-xs text-slate-400 mt-1">Must be a @gmail.com or Google Workspace account (not Yahoo/Outlook).</p>
                )}
              </div>
              );
            })}

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setStep('browse')}
                className="flex-1 border border-slate-300 text-slate-600 hover:bg-slate-50 py-3 rounded-xl font-semibold text-sm transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={handlePay}
                disabled={submitting}
                className="flex-1 bg-[#1e40af] hover:bg-[#1e3a8a] disabled:opacity-60 text-white py-3 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                {submitting ? 'Preparing…' : `Pay ₹${selectedProduct.price}`}
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );

  // ─── BROWSE / PRODUCT LISTING ───────────────────────────────────────────────
  return (
    <main className="min-h-screen bg-white dark:bg-[#050816]">
      {/* Scroll anchor — focused product snaps here */}
      <div ref={topRef} />

      {/* Hero */}
      <section className="relative bg-gradient-to-br from-[#0f172a] via-[#111c3a] to-[#172554] dark:from-[#050816] dark:via-[#0a122e] dark:to-[#0f172a] py-20 px-4 text-center overflow-hidden">
        <div className="absolute inset-0 antigravity-grid opacity-35 pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-cyan-500/15 border border-cyan-400/25 text-cyan-300 text-sm px-4 py-1.5 rounded-full mb-6">
            <BookOpen className="w-4 h-4" /> EDU YODHA Study Materials
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Purchase Study Notes</h1>
          <p className="text-slate-300 text-lg max-w-xl mx-auto mb-6">
            Buy once, access instantly via Google Drive. High-quality subject notes prepared by educators.
          </p>
          <a
            href="/my-orders"
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-all"
          >
            📦 Already purchased? View My Orders
          </a>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-10 px-4 bg-slate-50 dark:bg-[#070b19] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { step: '1', text: 'Select a subject' },
            { step: '2', text: 'Enter your Google email' },
            { step: '3', text: 'Complete payment' },
            { step: '4', text: 'Access notes instantly' },
          ].map(s => (
            <div key={s.step}>
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#2563eb] to-[#06b6d4] text-white font-bold text-lg flex items-center justify-center mx-auto mb-3 shadow-sm">{s.step}</div>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Products */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">

          {loadingProducts ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mr-3" /> Loading subjects…
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-20 text-slate-400">
              <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg">No study materials available yet.</p>
              <p className="text-sm mt-2">Check back soon or contact us.</p>
            </div>
          ) : (() => {
            // ── Shared product card helper ────────────────────────────────
            const ProductCard = ({ product, featured = false }: { product: Product; featured?: boolean }) => (
              <div
                ref={el => { productRefs.current[product._id] = el; }}
                onClick={() => !featured && focusProduct(product)}
                className={`bg-white dark:bg-[#0b1120] border rounded-2xl transition-all group ${
                  featured
                    ? 'border-[#1e40af] dark:border-cyan-500 shadow-xl shadow-blue-100 dark:shadow-cyan-500/10 p-8'
                    : 'border-slate-200 dark:border-slate-800 hover:shadow-lg hover:border-[#1e40af]/40 dark:hover:border-cyan-500/40 p-6 cursor-pointer'
                }`}
              >
                <div className={`flex items-start gap-4 ${featured ? 'mb-6' : 'mb-4'}`}>
                  <div className={`rounded-xl bg-[#1e40af]/10 dark:bg-cyan-500/10 flex items-center justify-center shrink-0 group-hover:bg-[#1e40af]/20 transition-colors ${featured ? 'w-16 h-16' : 'w-12 h-12'}`}>
                    <BookOpen className={`text-[#1e40af] dark:text-cyan-400 ${featured ? 'w-8 h-8' : 'w-6 h-6'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    {featured && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e40af] dark:text-cyan-300 bg-blue-50 dark:bg-cyan-500/10 border border-blue-200 dark:border-cyan-500/30 px-2.5 py-1 rounded-full mb-2">
                        📌 Selected
                      </span>
                    )}
                    <h3 className={`font-bold text-[#0f172a] dark:text-white ${featured ? 'text-2xl mb-2' : 'text-lg mb-1'}`}>{product.name}</h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">{product.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`font-bold text-[#1e40af] dark:text-cyan-400 ${featured ? 'text-3xl' : 'text-2xl'}`}>₹{product.price}</span>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        const url = `${window.location.origin}/notes?product=${product._id}`;
                        navigator.clipboard.writeText(url);
                        setCopiedProductId(product._id);
                        setTimeout(() => setCopiedProductId(''), 2500);
                      }}
                      className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
                        copiedProductId === product._id
                          ? 'bg-green-50 dark:bg-emerald-950/60 border-green-300 dark:border-emerald-700 text-green-600 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 hover:border-blue-200 hover:text-[#1e40af]'
                      }`}
                    >
                      {copiedProductId === product._id
                        ? <><Check className="w-3.5 h-3.5" /> Copied!</>
                        : <><Share2 className="w-3.5 h-3.5" /> Share</>}
                    </button>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); handleProceedToCheckout(product); }}
                    className={`flex items-center gap-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white rounded-xl font-bold transition-colors ${
                      featured ? 'px-8 py-3.5 text-base' : 'px-5 py-2.5 text-sm'
                    }`}
                  >
                    <ShoppingCart className={featured ? 'w-5 h-5' : 'w-4 h-4'} />
                    {featured ? `Buy Now — ₹${product.price}` : 'Buy Now'}
                  </button>
                </div>

                {featured && (
                  <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4 text-center text-xs text-slate-500">
                    <div>🔒 Secure Payment</div>
                    <div>📂 Instant Drive Access</div>
                    <div>📧 Email Confirmation</div>
                  </div>
                )}
              </div>
            );

            // ── focused view (click or ?product= URL) ────────────────────
            const focusedProduct = focusedProductId ? products.find(p => p._id === focusedProductId) : null;

            if (focusedProduct) {
              const recommended = products.filter(p => p._id !== focusedProduct._id && (p.category ?? 'others') === (focusedProduct.category ?? 'others'));
              const others = products.filter(p => p._id !== focusedProduct._id && (p.category ?? 'others') !== (focusedProduct.category ?? 'others')).slice(0, 3);

              return (
                <div>
                  {/* Back button */}
                  <button
                    onClick={clearFocus}
                    className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#1e40af] transition-colors"
                  >
                    ← Back to all subjects
                  </button>

                  {/* Featured product */}
                  <div className="mb-10">
                    <ProductCard product={focusedProduct} featured />
                  </div>

                  {/* Recommended from same category */}
                  {recommended.length > 0 && (
                    <div className="mb-10">
                      <h3 className="text-lg font-bold text-[#0f172a] mb-4 flex items-center gap-2">
                        <span className="w-1 h-6 bg-[#1e40af] rounded-full inline-block"></span>
                        More in this category
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {recommended.map(p => <ProductCard key={p._id} product={p} />)}
                      </div>
                    </div>
                  )}

                  {/* A few from other categories */}
                  {others.length > 0 && (
                    <div>
                      <h3 className="text-lg font-bold text-[#0f172a] mb-4 flex items-center gap-2">
                        <span className="w-1 h-6 bg-slate-300 rounded-full inline-block"></span>
                        You might also like
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {others.map(p => <ProductCard key={p._id} product={p} />)}
                      </div>
                    </div>
                  )}

                  <div className="text-center mt-10">
                    <button onClick={clearFocus} className="text-sm text-[#1e40af] hover:underline">← View all study materials</button>
                  </div>
                </div>
              );
            }

            // ── Normal view — all categories ─────────────────────────────
            const categories: { key: 'engineering' | 'kea' | 'others'; label: string; icon: React.ReactNode; color: string }[] = [
              { key: 'engineering', label: '🎓 Engineering EDU YODHA Notes', icon: <GraduationCap className="w-5 h-5" />, color: 'text-blue-700 dark:text-cyan-300 border-blue-200 dark:border-cyan-500/30 bg-blue-50 dark:bg-blue-950/40' },
              { key: 'kea', label: '📋 KEA Exams', icon: <FileText className="w-5 h-5" />, color: 'text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30 bg-purple-50 dark:bg-purple-950/40' },
              { key: 'others', label: '📁 Others', icon: <FolderOpen className="w-5 h-5" />, color: 'text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900' },
            ];

            return (
              <div>
                <h2 className="text-2xl font-bold text-[#0f172a] dark:text-white mb-2 text-center">Available Study Materials</h2>
                <p className="text-slate-500 dark:text-slate-400 text-center mb-8">Click on any subject to purchase and get instant access.</p>

                {/* Category Tabs */}
                <div className="flex flex-wrap justify-center gap-3 mb-10">
                  {[{ key: 'all', label: 'All', icon: <BookOpen className="w-4 h-4" /> },
                    { key: 'engineering', label: 'Engineering', icon: <GraduationCap className="w-4 h-4" /> },
                    { key: 'kea', label: 'KEA Exams', icon: <FileText className="w-4 h-4" /> },
                    { key: 'others', label: 'Others', icon: <FolderOpen className="w-4 h-4" /> },
                  ].map(cat => (
                    <button key={cat.key}
                      onClick={() => setActiveCategory(cat.key as typeof activeCategory)}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-all ${
                        activeCategory === cat.key
                          ? 'bg-gradient-to-r from-[#2563eb] to-[#0891b2] text-white shadow-lg shadow-blue-500/20'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-transparent dark:border-slate-800 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat.icon} {cat.label}
                      <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeCategory === cat.key ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-800'}`}>
                        {cat.key === 'all' ? products.length : products.filter(p => p.category === cat.key).length}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="space-y-12">
                  {(activeCategory === 'all' ? categories : categories.filter(c => c.key === activeCategory)).map(cat => {
                    const catProducts = products.filter(p => (p.category ?? 'others') === cat.key);
                    if (catProducts.length === 0) return null;
                    return (
                      <div key={cat.key}>
                        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border font-bold text-sm mb-6 ${cat.color}`}>
                          {cat.icon} {cat.label} <span className="ml-1 opacity-60">({catProducts.length})</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          {catProducts.map(product => <ProductCard key={product._id} product={product} />)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Trust Footer */}
      <section className="py-10 px-4 bg-slate-50 dark:bg-[#070b19] border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto text-center text-slate-500 dark:text-slate-400 text-sm">
          <p>🔒 Secure payment via Razorpay &nbsp;·&nbsp; 📂 Instant Google Drive access &nbsp;·&nbsp; 📧 Email confirmation included</p>
          <p className="mt-2">Questions? Contact us at <a href="mailto:eduyodha1@gmail.com" className="text-[#1e40af] dark:text-cyan-400 hover:underline">eduyodha1@gmail.com</a></p>
        </div>
      </section>
    </main>
  );
}
