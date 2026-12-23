'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  ShoppingCart,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
  GraduationCap,
  FileText,
  FolderOpen,
  Share2,
  Check,
  Stethoscope,
  Search,
  X,
  Zap,
  ShieldCheck,
  Mail,
  Wallet,
  Gift,
  MessageCircle,
} from 'lucide-react';
import { checkEmail } from '@/lib/emailValidation';
import {
  ENGINEERING_ODD_SEMESTERS,
  ENGINEERING_SCHEMES,
  EngineeringScheme,
  NOTES_CATEGORIES,
  NotesCategory,
  formatSemesterLabel,
  getNotesCategoryMeta,
  isEngineeringOddSemester,
  isEngineeringScheme,
  isNotesCategory,
  resolveEngineeringMeta,
} from '@/lib/notesCategories';

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  features?: string;
  category: NotesCategory;
  scheme?: string;
  semester?: string;
}

function renderCategoryIcon(category: NotesCategory | 'all', className = 'w-5 h-5') {
  switch (category) {
    case 'engineering':
      return <GraduationCap className={className} />;
    case 'nursing':
      return <Stethoscope className={className} />;
    case 'kea':
      return <FileText className={className} />;
    case 'others':
      return <FolderOpen className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}

function parseFeatures(features?: string): string[] {
  if (!features) return [];
  return features
    .split(/[\r\n,]+/)
    .map((f) => f.trim())
    .filter(Boolean);
}

const REF_STORAGE_KEY = 'eduyodha_ref_code';

function computeClientWalletBreakdown(
  price: number,
  walletBalance: number,
  applyWallet: boolean
): { walletToUse: number; cashToPay: number } {
  const cleanPrice = Math.max(0, Math.round(price));
  const avail = Math.max(0, Math.floor(walletBalance));
  if (!applyWallet || avail <= 0 || cleanPrice === 0) {
    return { walletToUse: 0, cashToPay: cleanPrice };
  }
  if (avail >= cleanPrice) {
    return { walletToUse: cleanPrice, cashToPay: 0 };
  }
  const walletToUse = Math.min(avail, Math.max(0, cleanPrice - 1));
  return { walletToUse, cashToPay: cleanPrice - walletToUse };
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
  const [activeCategory, setActiveCategory] = useState<'all' | NotesCategory>('all');
  const [activeScheme, setActiveScheme] = useState<'all' | EngineeringScheme>('all');
  const [activeSemester, setActiveSemester] = useState<'all' | string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedProductId, setCopiedProductId] = useState('');
  const [copiedCategoryKey, setCopiedCategoryKey] = useState('');
  const [copiedSuccessShare, setCopiedSuccessShare] = useState(false);
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<{
    name: string;
    email: string;
    referralCode?: string;
    walletBalance?: number;
  } | null>(null);
  const [activeReferral, setActiveReferral] = useState<{
    code: string;
    referrerFirstName: string;
  } | null>(null);
  const [useWallet, setUseWallet] = useState(true);
  const productRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const topRef = useRef<HTMLDivElement | null>(null);

  function buildNotesUrl(
    cat: 'all' | NotesCategory,
    scheme: 'all' | EngineeringScheme,
    sem: string
  ) {
    const qp = new URLSearchParams();
    if (cat !== 'all') qp.set('category', cat);
    if (cat === 'engineering' || cat === 'all') {
      if (scheme !== 'all') qp.set('scheme', scheme);
      if (sem !== 'all') qp.set('sem', sem);
    }
    const qs = qp.toString();
    return qs ? `/notes?${qs}` : '/notes';
  }

  function focusProduct(product: Product) {
    setFocusedProductId(product._id);
    setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  function selectCategory(cat: 'all' | NotesCategory) {
    setActiveCategory(cat);
    const nextScheme = cat === 'engineering' || cat === 'all' ? activeScheme : 'all';
    const nextSem = cat === 'engineering' || cat === 'all' ? activeSemester : 'all';
    if (cat !== 'engineering' && cat !== 'all') {
      setActiveScheme('all');
      setActiveSemester('all');
    }
    window.history.replaceState({}, '', buildNotesUrl(cat, nextScheme, nextSem));
  }

  function selectScheme(scheme: 'all' | EngineeringScheme) {
    const nextCat = activeCategory === 'all' ? 'engineering' : activeCategory;
    if (activeCategory !== 'engineering') setActiveCategory('engineering');
    setActiveScheme(scheme);
    window.history.replaceState({}, '', buildNotesUrl(nextCat, scheme, activeSemester));
  }

  function selectSemester(sem: string) {
    const nextCat = activeCategory === 'all' ? 'engineering' : activeCategory;
    if (activeCategory !== 'engineering') setActiveCategory('engineering');
    setActiveSemester(sem);
    window.history.replaceState({}, '', buildNotesUrl(nextCat, activeScheme, sem));
  }

  function clearFocus() {
    setFocusedProductId(null);
    window.history.replaceState({}, '', buildNotesUrl(activeCategory, activeScheme, activeSemester));
  }

  function refreshStudentProfile() {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then((d: {
        authenticated?: boolean;
        user?: { name: string; email: string; referralCode?: string; walletBalance?: number } | null;
      }) => {
        if (d.authenticated && d.user) {
          setSignedInUser({
            name: d.user.name,
            email: d.user.email,
            referralCode: d.user.referralCode || '',
            walletBalance: d.user.walletBalance ?? 0,
          });
          window.dispatchEvent(new Event('eduyodha-auth-changed'));
        }
      })
      .catch(() => {});
  }

  function buildProductShareUrl(productId: string): string {
    const base = `${window.location.origin}/notes?product=${productId}`;
    return signedInUser?.referralCode ? `${base}&ref=${encodeURIComponent(signedInUser.referralCode)}` : base;
  }

  function buildWhatsAppShareUrl(product: Product): string {
    const url = buildProductShareUrl(product._id);
    const text = `Check out "${product.name}" (₹${product.price}) on EDU YODHA with instant Google Drive access:\n${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pid = params.get('product');
    const catParam = params.get('category');
    const schemeParam = params.get('scheme');
    const semParam = params.get('sem');
    const refParam = (params.get('ref') || '').trim().toUpperCase();

    if (refParam) {
      try {
        localStorage.setItem(
          REF_STORAGE_KEY,
          JSON.stringify({ code: refParam, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 })
        );
      } catch {
        // ignore storage restrictions
      }
    }

    let candidateRef = refParam;
    if (!candidateRef) {
      try {
        const raw = localStorage.getItem(REF_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { code?: string; expiresAt?: number };
          if (parsed.code && (!parsed.expiresAt || parsed.expiresAt > Date.now())) {
            candidateRef = parsed.code;
          } else {
            localStorage.removeItem(REF_STORAGE_KEY);
          }
        }
      } catch {
        // ignore
      }
    }

    if (candidateRef) {
      fetch(`/api/referrals/validate?code=${encodeURIComponent(candidateRef)}`)
        .then(r => r.json())
        .then((d: { valid?: boolean; referralCode?: string; referrerFirstName?: string }) => {
          if (d.valid && d.referralCode) {
            setActiveReferral({
              code: d.referralCode,
              referrerFirstName: d.referrerFirstName || 'A friend',
            });
          } else if (refParam) {
            // Clear invalid/self ref code
            localStorage.removeItem(REF_STORAGE_KEY);
          }
        })
        .catch(() => {});
    }

    fetch('/api/notes/products')
      .then(r => r.json())
      .then((d: { products: Product[] }) => {
        setProducts(d.products ?? []);
        if (pid) {
          setFocusedProductId(pid);
        } else {
          if (isNotesCategory(catParam)) {
            setActiveCategory(catParam);
          } else if (isEngineeringScheme(schemeParam) || isEngineeringOddSemester(semParam)) {
            setActiveCategory('engineering');
          }
          if (isEngineeringScheme(schemeParam)) setActiveScheme(schemeParam);
          if (isEngineeringOddSemester(semParam)) setActiveSemester(semParam);
        }
      })
      .catch(() => setProducts([]))
      .finally(() => setLoadingProducts(false));

    fetch('/api/auth/me')
      .then(r => r.json())
      .then((d: {
        authenticated?: boolean;
        user?: { name: string; email: string; referralCode?: string; walletBalance?: number } | null;
      }) => {
        if (d.authenticated && d.user) {
          setSignedInUser({
            name: d.user.name,
            email: d.user.email,
            referralCode: d.user.referralCode || '',
            walletBalance: d.user.walletBalance ?? 0,
          });
        }
      })
      .catch(() => {});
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
    setUseWallet((signedInUser?.walletBalance ?? 0) > 0);
    setForm({
      studentName: signedInUser?.name ?? '',
      studentEmail: signedInUser?.email ?? '',
      googleEmail: signedInUser?.email ?? '',
      mobileNumber: '',
    });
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
          referralCode: activeReferral?.code || '',
          useWallet: Boolean(useWallet && (signedInUser?.walletBalance ?? 0) > 0),
        }),
      });
      const data = await res.json() as {
        success: boolean; error?: string;
        paidByWallet?: boolean;
        accessStatus?: string;
        driveFolderUrl?: string | null;
        orderId?: string; razorpayOrderId?: string;
        amount?: number; productName?: string; keyId?: string;
      };

      if (!data.success) {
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

      // 100% Wallet-paid order -> direct unlock without Razorpay
      if (data.paidByWallet) {
        refreshStudentProfile();
        if (data.accessStatus === 'granted' && data.driveFolderUrl) {
          setDriveFolderUrl(data.driveFolderUrl);
          setStep('success');
        } else {
          setStep('pending-access');
        }
        return;
      }

      if (!data.razorpayOrderId) {
        setErrorMsg(data.error ?? 'Failed to create payment order.');
        setStep('error');
        return;
      }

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
          refreshStudentProfile();
          setDriveFolderUrl(data.driveFolderUrl);
          setStep('success');
          return;
        }
        if (data.success && data.accessStatus !== 'granted') {
          refreshStudentProfile();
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
    <main className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <Loader2 className="w-14 h-14 text-[#1e40af] animate-spin mx-auto mb-6" />
        <h2 className="text-2xl font-bold text-[#0f172a] mb-2">Processing Payment…</h2>
        <p className="text-slate-500">Please wait while we verify your payment and set up your access.</p>
      </div>
    </main>
  );

  if (step === 'success') return (
    <main className="min-h-screen bg-white flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-3xl font-bold text-[#0f172a] mb-3">Your Notes Are Ready!</h2>
        <p className="text-slate-500 mb-2">
          <strong>{selectedProduct?.name}</strong> access has been granted to:
        </p>
        <p className="text-[#1e40af] font-semibold mb-6">{form.googleEmail}</p>
        <p className="text-sm text-slate-500 mb-6">
          An email with instructions has been sent to <strong>{form.studentEmail}</strong>.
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

        {/* Post-Purchase 12% Referral Share Box */}
        {selectedProduct && (
          <div className="mt-8 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-blue-50/60 p-5 text-left">
            <div className="flex items-center gap-2 mb-1.5">
              <Gift className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-bold text-[#0f172a]">
                Share with Classmates &amp; Earn 12% Credit!
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              {signedInUser?.referralCode ? (
                <>
                  Share your referral link below. You earn{' '}
                  <strong className="text-emerald-700">
                    ₹{Math.round(selectedProduct.price * 0.12)} (12%)
                  </strong>{' '}
                  in your EDU YODHA wallet for every friend who buys, and you can use it to buy your next subject!
                </>
              ) : (
                <>
                  Sign in with Google to activate your personal referral link and earn{' '}
                  <strong className="text-emerald-700">12% wallet credit</strong> whenever friends buy through your link.
                </>
              )}
            </p>
            {signedInUser?.referralCode ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <a
                  href={buildWhatsAppShareUrl(selectedProduct)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Share on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildProductShareUrl(selectedProduct._id));
                    setCopiedSuccessShare(true);
                    setTimeout(() => setCopiedSuccessShare(false), 2500);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-white border border-slate-300 hover:border-[#1e40af] text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors"
                >
                  {copiedSuccessShare ? (
                    <><Check className="w-4 h-4 text-emerald-600" /> Link Copied!</>
                  ) : (
                    <><Share2 className="w-4 h-4 text-[#1e40af]" /> Copy Referral Link</>
                  )}
                </button>
              </div>
            ) : (
              <a
                href="/login?next=/my-orders"
                className="inline-flex items-center justify-center gap-2 w-full bg-[#1e40af] hover:bg-[#1e3a8a] text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors"
              >
                Sign in with Google to Get Referral Link →
              </a>
            )}
          </div>
        )}

        <button
          onClick={() => { setStep('browse'); setSelectedProduct(null); }}
          className="mt-6 text-sm text-slate-500 hover:text-slate-700 underline"
        >
          Buy more subjects
        </button>
        <a href="/my-orders" className="mt-2 block text-sm text-[#1e40af] hover:underline">
          📦 View all my orders &amp; referral wallet
        </a>
      </div>
    </main>
  );

  if (step === 'pending-access') return (
    <main className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-[#1e40af]" />
        </div>
        <h2 className="text-2xl font-bold text-[#0f172a] mb-3">Payment Successful!</h2>
        <p className="text-slate-500 mb-6">Your study materials are being prepared and checked automatically every few seconds…</p>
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
  if (step === 'checkout' && selectedProduct) {
    const availWallet = signedInUser?.walletBalance ?? 0;
    const { walletToUse, cashToPay } = computeClientWalletBreakdown(
      selectedProduct.price,
      availWallet,
      useWallet
    );

    return (
    <main className="min-h-screen bg-white">
      <section className="bg-[#0f172a] py-16 px-4 text-center">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Complete Your Purchase</h1>
          <p className="text-slate-400">You are purchasing: <span className="text-white font-semibold">{selectedProduct.name}</span></p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="max-w-lg mx-auto">
          {/* Product Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 mb-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#0f172a] text-lg">{selectedProduct.name}</p>
                <p className="text-slate-500 text-sm mt-1">{selectedProduct.description}</p>
              </div>
              <div className="text-right shrink-0">
                {walletToUse > 0 ? (
                  <>
                    <p className="text-xs text-slate-400 line-through">₹{selectedProduct.price}</p>
                    <p className="text-2xl font-bold text-emerald-700">
                      {cashToPay === 0 ? 'FREE' : `₹${cashToPay}`}
                    </p>
                  </>
                ) : (
                  <p className="text-2xl font-bold text-[#1e40af]">₹{selectedProduct.price}</p>
                )}
              </div>
            </div>

            {activeReferral && (
              <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-2 text-xs text-emerald-700 font-medium">
                <Gift className="w-4 h-4 shrink-0" />
                Referred by {activeReferral.referrerFirstName} ({activeReferral.code})
              </div>
            )}
          </div>

          {/* Referral Wallet Redemption Box */}
          {signedInUser && availWallet > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-6">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useWallet}
                  onChange={(e) => setUseWallet(e.target.checked)}
                  className="mt-1 w-4 h-4 text-emerald-600 rounded"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-emerald-950 inline-flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-emerald-700" /> Use EDU YODHA Referral Wallet
                    </span>
                    <span className="text-xs font-bold text-emerald-700 bg-white border border-emerald-200 px-2 py-0.5 rounded-full">
                      ₹{availWallet} available
                    </span>
                  </div>
                  {walletToUse > 0 ? (
                    <p className="text-xs text-emerald-800 mt-1">
                      Applying <strong>-₹{walletToUse}</strong> from your wallet.{' '}
                      {cashToPay === 0
                        ? 'Your wallet covers 100% — instant unlock with no payment needed!'
                        : `Remaining payable via Razorpay: ₹${cashToPay}.`}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-600 mt-1">
                      Check to discount this order using your referral wallet balance.
                    </p>
                  )}
                </div>
              </label>
            </div>
          )}

          {/* Important Notice */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p>
                <strong>Important:</strong> Please enter the correct Google account email. Your purchased study materials will automatically be shared with this account after successful payment.
              </p>
              {!signedInUser && (
                <p className="mt-1.5 text-xs">
                  Want to auto-fill?{' '}
                  <a href="/login?next=/notes" className="text-[#1e40af] font-semibold underline">
                    Sign in with Google first →
                  </a>
                </p>
              )}
            </div>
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
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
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
                  className={`w-full border rounded-xl px-4 py-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30 ${
                    formErrors[field.id] ? 'border-red-400 bg-red-50' : 'border-slate-300'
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
                {submitting
                  ? 'Preparing…'
                  : cashToPay === 0
                    ? 'Unlock Free with Wallet'
                    : `Pay ₹${cashToPay}`}
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
    );
  }

  // ─── BROWSE / PRODUCT LISTING ───────────────────────────────────────────────
  return (
    <main className="min-h-screen bg-white">
      {/* Scroll anchor — focused product snaps here */}
      <div ref={topRef} />

      {/* Hero */}
      <section className="bg-[#0f172a] py-20 px-4 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-[#1e40af]/20 text-[#60a5fa] text-sm px-4 py-1.5 rounded-full mb-6">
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
      <section className="py-10 px-4 bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { step: '1', text: 'Select a subject' },
            { step: '2', text: 'Enter your Google email' },
            { step: '3', text: 'Complete payment' },
            { step: '4', text: 'Access notes instantly' },
          ].map(s => (
            <div key={s.step}>
              <div className="w-10 h-10 rounded-full bg-[#1e40af] text-white font-bold text-lg flex items-center justify-center mx-auto mb-3">{s.step}</div>
              <p className="text-sm text-slate-600 font-medium">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Products */}
      <section className="py-14 px-4">
        <div className="max-w-5xl mx-auto">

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
            const ProductCard = ({ product, featured = false }: { product: Product; featured?: boolean }) => {
              const catMeta = getNotesCategoryMeta(product.category);
              const featureItems = parseFeatures(product.features);
              const visibleFeatures = featured ? featureItems : featureItems.slice(0, 3);
              const hasImage = Boolean(product.imageUrl && /^https?:\/\//i.test(product.imageUrl.trim()));
              const engMeta = catMeta.key === 'engineering' ? resolveEngineeringMeta(product) : null;

              return (
                <div
                  ref={el => { productRefs.current[product._id] = el; }}
                  onClick={() => !featured && focusProduct(product)}
                  className={`bg-white border rounded-2xl transition-all group flex flex-col justify-between ${
                    featured
                      ? 'border-[#1e40af] shadow-xl shadow-blue-100/70 p-6 sm:p-8'
                      : 'border-slate-200 hover:shadow-lg hover:border-[#1e40af]/40 p-6 cursor-pointer'
                  }`}
                >
                  <div>
                    {/* Top badges */}
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${catMeta.badgeClass}`}>
                          {renderCategoryIcon(catMeta.key, 'w-3.5 h-3.5')}
                          {catMeta.shortLabel}
                        </span>
                        {engMeta?.scheme && (
                          <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            {engMeta.scheme} Scheme
                          </span>
                        )}
                        {engMeta?.semester && (
                          <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {formatSemesterLabel(engMeta.semester)}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <Zap className="w-3 h-3" /> Instant Access
                      </span>
                    </div>

                    {hasImage && (
                      <div className="mb-4 overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.imageUrl!.trim()}
                          alt={product.name}
                          className={`w-full object-cover ${featured ? 'max-h-60' : 'h-40'}`}
                        />
                      </div>
                    )}

                    <div className={`flex items-start gap-4 ${featured ? 'mb-5' : 'mb-4'}`}>
                      <div className={`rounded-xl flex items-center justify-center shrink-0 transition-colors ${catMeta.iconWrapClass} ${featured ? 'w-14 h-14' : 'w-11 h-11'}`}>
                        {renderCategoryIcon(catMeta.key, featured ? 'w-7 h-7' : 'w-5 h-5')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-bold text-[#0f172a] leading-snug ${featured ? 'text-2xl mb-2' : 'text-lg mb-1.5 group-hover:text-[#1e40af] transition-colors'}`}>
                          {product.name}
                        </h3>
                        <p className={`text-slate-500 text-sm leading-relaxed ${featured ? '' : 'line-clamp-2'}`}>
                          {product.description || 'Complete structured study materials with instant Google Drive access.'}
                        </p>
                      </div>
                    </div>

                    {visibleFeatures.length > 0 && (
                      <ul className="space-y-1.5 mb-5 bg-slate-50/80 border border-slate-100 rounded-xl p-3">
                        {visibleFeatures.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">One-time fee</span>
                          <span className={`font-extrabold text-[#0f172a] ${featured ? 'text-3xl' : 'text-2xl'}`}>₹{product.price}</span>
                        </div>
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            const url = buildProductShareUrl(product._id);
                            navigator.clipboard.writeText(url);
                            setCopiedProductId(product._id);
                            setTimeout(() => setCopiedProductId(''), 2500);
                          }}
                          title={signedInUser?.referralCode ? 'Copy your 12% referral link' : 'Copy product link'}
                          className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
                            copiedProductId === product._id
                              ? 'bg-green-50 border-green-300 text-green-600'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-blue-50 hover:border-blue-200 hover:text-[#1e40af]'
                          }`}
                        >
                          {copiedProductId === product._id
                            ? <><Check className="w-3.5 h-3.5" /> {signedInUser?.referralCode ? 'Ref Copied' : 'Copied'}</>
                            : <><Share2 className="w-3.5 h-3.5" /> {signedInUser?.referralCode ? 'Earn 12%' : 'Share'}</>}
                        </button>
                        {signedInUser?.referralCode && (
                          <a
                            href={buildWhatsAppShareUrl(product)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            title="Share on WhatsApp & earn 12%"
                            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 transition-all"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <button
                        onClick={e => { e.stopPropagation(); handleProceedToCheckout(product); }}
                        className={`flex items-center gap-2 bg-[#1e40af] hover:bg-[#1e3a8a] text-white rounded-xl font-bold transition-colors shadow-sm ${
                          featured ? 'px-7 py-3.5 text-base' : 'px-5 py-2.5 text-sm'
                        }`}
                      >
                        <ShoppingCart className={featured ? 'w-5 h-5' : 'w-4 h-4'} />
                        {featured ? `Buy Now — ₹${product.price}` : 'Buy Now'}
                      </button>
                    </div>

                    {featured && (
                      <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-center text-xs text-slate-500">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#1e40af]" /> Secure Payment
                        </div>
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <Zap className="w-4 h-4 text-emerald-600" /> Instant Drive Access
                        </div>
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <Mail className="w-4 h-4 text-slate-600" /> Email Receipt
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            };

            // ── focused view (click or ?product= URL) ────────────────────
            const focusedProduct = focusedProductId ? products.find(p => p._id === focusedProductId) : null;

            if (focusedProduct) {
              const focusedCat = getNotesCategoryMeta(focusedProduct.category).key;
              const recommended = products.filter(p => p._id !== focusedProduct._id && getNotesCategoryMeta(p.category).key === focusedCat);
              const others = products.filter(p => p._id !== focusedProduct._id && getNotesCategoryMeta(p.category).key !== focusedCat).slice(0, 3);

              return (
                <div>
                  <button
                    onClick={clearFocus}
                    className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1e40af] transition-colors"
                  >
                    ← Back to all subjects
                  </button>

                  <div className="mb-10">
                    <ProductCard product={focusedProduct} featured />
                  </div>

                  {recommended.length > 0 && (
                    <div className="mb-10">
                      <h3 className="text-lg font-bold text-[#0f172a] mb-4 flex items-center gap-2">
                        <span className="w-1 h-6 bg-[#1e40af] rounded-full inline-block"></span>
                        More in {getNotesCategoryMeta(focusedProduct.category).shortLabel}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {recommended.map(p => <ProductCard key={p._id} product={p} />)}
                      </div>
                    </div>
                  )}

                  {others.length > 0 && (
                    <div>
                      <h3 className="text-lg font-bold text-[#0f172a] mb-4 flex items-center gap-2">
                        <span className="w-1 h-6 bg-slate-300 rounded-full inline-block"></span>
                        You might also like
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {others.map(p => <ProductCard key={p._id} product={p} />)}
                      </div>
                    </div>
                  )}

                  <div className="text-center mt-10">
                    <button onClick={clearFocus} className="text-sm font-medium text-[#1e40af] hover:underline">← View all study materials</button>
                  </div>
                </div>
              );
            }

            // ── Normal view — all categories + search ────────────────────
            const normalizedSearch = searchQuery.trim().toLowerCase();
            const filteredProducts = normalizedSearch
              ? products.filter(p => {
                  const eng = resolveEngineeringMeta(p);
                  return `${p.name} ${p.description} ${p.features ?? ''} ${getNotesCategoryMeta(p.category).label} ${eng.scheme ? `${eng.scheme} scheme` : ''} ${eng.semester ? formatSemesterLabel(eng.semester) : ''}`
                    .toLowerCase()
                    .includes(normalizedSearch);
                })
              : products;

            const categoriesToRender =
              activeCategory === 'all'
                ? NOTES_CATEGORIES
                : NOTES_CATEGORIES.filter(c => c.key === activeCategory);

            const hasAnyRenderedProducts = categoriesToRender.some(cat =>
              filteredProducts.some(p => getNotesCategoryMeta(p.category).key === cat.key)
            );

            const renderEngineeringCatalog = (engProducts: Product[]) => {
              const withMeta = engProducts.map(p => ({
                product: p,
                meta: resolveEngineeringMeta(p),
              }));

              const schemesToShow =
                activeScheme === 'all'
                  ? [...ENGINEERING_SCHEMES]
                  : [activeScheme];

              const semestersToShow =
                activeSemester === 'all'
                  ? [...ENGINEERING_ODD_SEMESTERS]
                  : [activeSemester];

              const matchesSchemeFilter = (s: EngineeringScheme | '') =>
                activeScheme === 'all' ? true : s === activeScheme;
              const matchesSemFilter = (sem: string) =>
                activeSemester === 'all' ? true : sem === activeSemester;

              const filteredEng = withMeta.filter(
                item => matchesSchemeFilter(item.meta.scheme) && matchesSemFilter(item.meta.semester)
              );

              const untaggedEng =
                activeScheme === 'all'
                  ? filteredEng.filter(item => !item.meta.scheme)
                  : [];

              return (
                <div>
                  {/* Scheme & Semester Structure Bar */}
                  <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-slate-50 p-4 sm:p-5 mb-7 space-y-4">
                    {/* Scheme Pills */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
                          1. Select VTU Scheme
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Organized for 2025 &amp; 2022 Scheme (1st, 3rd, 5th &amp; 7th Semesters)
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => selectScheme('all')}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            activeScheme === 'all'
                              ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                          }`}
                        >
                          All Schemes ({engProducts.length})
                        </button>
                        {ENGINEERING_SCHEMES.map(sch => {
                          const cnt = withMeta.filter(i => i.meta.scheme === sch).length;
                          const isSel = activeScheme === sch;
                          return (
                            <button
                              key={sch}
                              type="button"
                              onClick={() => selectScheme(sch)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                isSel
                                  ? 'bg-[#1e40af] text-white border-[#1e40af] shadow-sm'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                              }`}
                            >
                              {sch} Scheme ({cnt})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Semester Pills */}
                    <div className="pt-3 border-t border-blue-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
                        2. Select Semester
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => selectSemester('all')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            activeSemester === 'all'
                              ? 'bg-[#0f172a] text-white border-[#0f172a]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                          }`}
                        >
                          All Semesters
                        </button>
                        {ENGINEERING_ODD_SEMESTERS.map(sem => {
                          const cnt = withMeta.filter(
                            i =>
                              (activeScheme === 'all' || i.meta.scheme === activeScheme) &&
                              i.meta.semester === sem
                          ).length;
                          const isSel = activeSemester === sem;
                          return (
                            <button
                              key={sem}
                              type="button"
                              onClick={() => selectSemester(sem)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                isSel
                                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                              }`}
                            >
                              {formatSemesterLabel(sem)} ({cnt})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Structured Scheme -> Semester Sections */}
                  {filteredEng.length === 0 ? (
                    <div className="text-center py-12 px-6 rounded-2xl border border-dashed border-blue-200 bg-blue-50/30">
                      <p className="text-base font-bold text-[#0f172a] mb-1">
                        {activeScheme !== 'all' ? `${activeScheme} Scheme` : 'Engineering'}
                        {activeSemester !== 'all' ? ` · ${formatSemesterLabel(activeSemester)}` : ''} notes coming soon
                      </p>
                      <p className="text-xs sm:text-sm text-slate-500 mb-4">
                        Notes for this scheme and semester are being updated. Try another semester or view all Engineering materials.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveScheme('all');
                          setActiveSemester('all');
                          window.history.replaceState({}, '', buildNotesUrl('engineering', 'all', 'all'));
                        }}
                        className="px-4 py-2 rounded-xl bg-[#1e40af] hover:bg-[#1e3a8a] text-white text-xs font-semibold"
                      >
                        Show All Engineering Notes
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-8">
                      {schemesToShow.map(scheme => {
                        const schemeItems = filteredEng.filter(i => i.meta.scheme === scheme);
                        if (schemeItems.length === 0 && activeScheme === 'all') return null;

                        const extraSemItems =
                          activeSemester === 'all'
                            ? schemeItems.filter(
                                i => !ENGINEERING_ODD_SEMESTERS.includes(i.meta.semester as '1' | '3' | '5' | '7')
                              )
                            : [];

                        return (
                          <div key={scheme} className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200">
                              <div className="flex items-center gap-2.5">
                                <span className="px-3 py-1 rounded-lg bg-[#1e40af] text-white text-xs font-bold tracking-wide">
                                  {scheme} SCHEME
                                </span>
                                <span className="text-xs font-semibold text-slate-500">
                                  {schemeItems.length} {schemeItems.length === 1 ? 'subject' : 'subjects'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const url = `${window.location.origin}/notes?category=engineering&scheme=${scheme}`;
                                  navigator.clipboard.writeText(url);
                                  setCopiedCategoryKey(`eng-${scheme}`);
                                  setTimeout(() => setCopiedCategoryKey(''), 2500);
                                }}
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                                  copiedCategoryKey === `eng-${scheme}`
                                    ? 'bg-green-50 border-green-300 text-green-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-[#1e40af]'
                                }`}
                              >
                                {copiedCategoryKey === `eng-${scheme}`
                                  ? <><Check className="w-3.5 h-3.5" /> Link Copied</>
                                  : <><Share2 className="w-3.5 h-3.5" /> Share {scheme} Scheme</>}
                              </button>
                            </div>

                            {schemeItems.length === 0 ? (
                              <p className="text-sm text-slate-500 py-4 text-center">
                                Notes for {scheme} Scheme are being added soon.
                              </p>
                            ) : (
                              <div className="space-y-6">
                                {semestersToShow.map(sem => {
                                  const semItems = schemeItems.filter(i => i.meta.semester === sem);
                                  if (semItems.length === 0) return null;
                                  return (
                                    <div key={`${scheme}-${sem}`}>
                                      <div className="flex items-center gap-2 mb-3">
                                        <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                                        <h4 className="text-sm font-bold text-[#0f172a]">
                                          {scheme} Scheme · {formatSemesterLabel(sem)}
                                        </h4>
                                        <span className="text-xs text-slate-400 font-medium">
                                          ({semItems.length})
                                        </span>
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        {semItems.map(i => (
                                          <ProductCard key={i.product._id} product={i.product} />
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}

                                {extraSemItems.length > 0 && (
                                  <div>
                                    <div className="flex items-center gap-2 mb-3">
                                      <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                                      <h4 className="text-sm font-bold text-[#0f172a]">
                                        {scheme} Scheme · General / Other Semesters
                                      </h4>
                                      <span className="text-xs text-slate-400 font-medium">
                                        ({extraSemItems.length})
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                      {extraSemItems.map(i => (
                                        <ProductCard key={i.product._id} product={i.product} />
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {untaggedEng.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                            <h4 className="text-sm font-bold text-[#0f172a]">
                              Other Engineering Study Materials
                            </h4>
                            <span className="text-xs text-slate-400 font-medium">
                              ({untaggedEng.length})
                            </span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {untaggedEng.map(i => (
                              <ProductCard key={i.product._id} product={i.product} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div>
                <div className="text-center max-w-2xl mx-auto mb-8">
                  <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#1e40af] bg-blue-50 border border-blue-200 px-3 py-1 rounded-full mb-3">
                    Curated Study Catalog
                  </span>
                  <h2 className="text-2xl md:text-3xl font-bold text-[#0f172a] mb-2">
                    Explore Notes by Stream &amp; Exam
                  </h2>
                  <p className="text-slate-500 text-sm md:text-base">
                    Choose your stream below—including Engineering, BSc Nursing, and KEA Exams—for instant Google Drive access.
                  </p>
                </div>

                {/* Search Box */}
                <div className="max-w-lg mx-auto mb-8">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search by subject, code, BSc Nursing, VTU, KEA…"
                      className="w-full pl-11 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1e40af] focus:ring-2 focus:ring-[#1e40af]/15 transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Tabs — Professional Card Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-12">
                  <button
                    type="button"
                    onClick={() => selectCategory('all')}
                    className={`flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl border text-left transition-all ${
                      activeCategory === 'all'
                        ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-md shadow-slate-900/15'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        activeCategory === 'all' ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <span className="font-semibold text-xs sm:text-sm truncate">All Notes</span>
                    </div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      activeCategory === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {products.length}
                    </span>
                  </button>

                  {NOTES_CATEGORIES.map(cat => {
                    const count = products.filter(p => getNotesCategoryMeta(p.category).key === cat.key).length;
                    const isActive = activeCategory === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => selectCategory(cat.key)}
                        className={`flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl border text-left transition-all ${
                          isActive
                            ? cat.tabActiveClass
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isActive ? 'bg-white/20 text-white' : cat.iconWrapClass
                          }`}>
                            {renderCategoryIcon(cat.key, 'w-4 h-4')}
                          </span>
                          <span className="font-semibold text-xs sm:text-sm truncate">{cat.shortLabel}</span>
                        </div>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!hasAnyRenderedProducts ? (
                  <div className="text-center py-14 px-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70">
                    <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-400">
                      {renderCategoryIcon(activeCategory, 'w-6 h-6')}
                    </div>
                    <h3 className="text-lg font-bold text-[#0f172a] mb-1">
                      {normalizedSearch
                        ? `No matches for "${searchQuery}"`
                        : `${getNotesCategoryMeta(activeCategory === 'all' ? 'others' : activeCategory).label} notes coming soon`}
                    </h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                      {normalizedSearch
                        ? 'Try a different keyword or clear the filter to browse all available study materials.'
                        : 'New study materials for this category are being prepared. Check back soon or explore other streams.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        selectCategory('all');
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e40af] hover:bg-[#1e3a8a] text-white text-sm font-semibold transition-colors"
                    >
                      View All Study Materials
                    </button>
                  </div>
                ) : (
                  <div className="space-y-12">
                    {categoriesToRender.map(cat => {
                      const catProducts = filteredProducts.filter(p => getNotesCategoryMeta(p.category).key === cat.key);
                      if (catProducts.length === 0) return null;
                      return (
                        <div key={cat.key}>
                          <div className={`rounded-2xl border border-slate-200 px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cat.sectionAccentClass}`}>
                            <div className="flex items-start sm:items-center gap-3.5">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cat.iconWrapClass}`}>
                                {renderCategoryIcon(cat.key, 'w-5 h-5')}
                              </div>
                              <div>
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <h3 className="text-lg font-bold text-[#0f172a]">{cat.label}</h3>
                                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                                    {catProducts.length} {catProducts.length === 1 ? 'subject' : 'subjects'}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{cat.subtitle}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/notes?category=${cat.key}`;
                                navigator.clipboard.writeText(url);
                                setCopiedCategoryKey(cat.key);
                                setTimeout(() => setCopiedCategoryKey(''), 2500);
                              }}
                              className={`self-start sm:self-center inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all shrink-0 ${
                                copiedCategoryKey === cat.key
                                  ? 'bg-green-50 border-green-300 text-green-700'
                                  : 'bg-white border-slate-200 text-slate-600 hover:border-[#1e40af]/40 hover:text-[#1e40af]'
                              }`}
                            >
                              {copiedCategoryKey === cat.key
                                ? <><Check className="w-3.5 h-3.5" /> Link Copied</>
                                : <><Share2 className="w-3.5 h-3.5" /> Share Category</>}
                            </button>
                          </div>

                          {cat.key === 'engineering' ? (
                            renderEngineeringCatalog(catProducts)
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                              {catProducts.map(product => <ProductCard key={product._id} product={product} />)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      {/* Trust Footer */}
      <section className="py-10 px-4 bg-slate-50 border-t border-slate-200">
        <div className="max-w-4xl mx-auto text-center text-slate-500 text-sm">
          <p>🔒 Secure payment via Razorpay &nbsp;·&nbsp; 📂 Instant Google Drive access &nbsp;·&nbsp; 📧 Email confirmation included</p>
          <p className="mt-2">Questions? Contact us at <a href="mailto:eduyodha1@gmail.com" className="text-[#1e40af] hover:underline">eduyodha1@gmail.com</a></p>
        </div>
      </section>
    </main>
  );
}
