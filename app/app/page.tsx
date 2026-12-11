'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Download, Smartphone, ShieldCheck, BookOpen, GraduationCap,
  CheckCircle2, Globe, ArrowRight, Package
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function MobileAppPage() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function handleWebAppInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstalled(true);
      setInstallPrompt(null);
    }
  }

  return (
    <main className="min-h-screen bg-white dark:bg-[#050816]">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1e40af] text-white py-20 px-4">
        <div className="max-w-5xl mx-auto grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
              <ShieldCheck className="w-4 h-4" /> Official EDU YODHA LLP Mobile App · VTU Partner
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight">
              Download the Official <span className="text-cyan-300">EDU YODHA</span> Android App
            </h1>
            <p className="text-blue-100 text-base sm:text-lg leading-relaxed">
              Carry your VTU-aligned internships, purchased study notes, instant Google Drive links, and payment receipts right on your Android phone.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a
                href="/eduyodha.apk"
                download="EDU-YODHA-Official.apk"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-white text-[#0f172a] hover:bg-blue-50 font-bold text-sm shadow-lg transition-colors"
              >
                <Download className="w-5 h-5 text-[#1e40af]" />
                Download Official APK (v1.0.0)
              </a>

              {installPrompt ? (
                <button
                  type="button"
                  onClick={handleWebAppInstall}
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#0f172a] font-bold text-sm transition-colors"
                >
                  <Globe className="w-5 h-5" />
                  1-Tap Install Web App
                </button>
              ) : (
                <Link
                  href="/notes"
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition-colors"
                >
                  Browse Study Notes <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>

            {installed && (
              <p className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Web App installed! Check your Home Screen.
              </p>
            )}

            <p className="text-xs text-blue-200/80">
              Signed APK (`com.eduyodha.app`) · Android 7.0+ · Supports Razorpay UPI, WhatsApp &amp; Google Drive
            </p>
          </div>

          {/* Phone Brand Preview Card */}
          <div className="md:col-span-5 flex justify-center">
            <div className="w-full max-w-xs bg-white text-slate-900 rounded-3xl p-6 shadow-2xl border-4 border-slate-800 space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <img
                  src="/eduyodha-logo.jpg"
                  alt="EDU YODHA App Icon"
                  className="w-14 h-14 rounded-2xl object-contain border border-slate-200 p-1 bg-white shadow-sm"
                />
                <div>
                  <h2 className="font-bold text-base text-[#0f172a]">EDU YODHA</h2>
                  <p className="text-xs text-slate-500">EDU YODHA LLP · Official</p>
                  <span className="inline-block mt-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Verified Release v1.0.0
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <img src="/vtu-logo.png" alt="VTU Belagavi" className="w-9 h-9 object-contain rounded" />
                <div>
                  <p className="text-xs font-bold text-[#0f172a]">VTU Approved Company</p>
                  <p className="text-[11px] text-slate-500">Official Internship Portal Partner</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#1e40af]" />
                  <span>Direct Study Notes &amp; Drive Access</span>
                </div>
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#1e40af]" />
                  <span>12 VTU-Aligned Internship Programs</span>
                </div>
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#1e40af]" />
                  <span>Instant Order &amp; Receipt Lookup</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Install Guide */}
      <section className="py-16 px-4 bg-slate-50 dark:bg-[#070b19]">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0f172a] dark:text-white mb-2">
              How to Install on Your Phone
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-sm">
              Choose either the direct Android APK download or Chrome&apos;s built-in Install App option.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0b1120] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1e40af] dark:text-cyan-400 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f172a] dark:text-white">Method 1: Android APK (`eduyodha.apk`)</h3>
              <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal pl-5">
                <li>Tap <strong>Download Official APK</strong> above to download <code className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">EDU-YODHA-Official.apk</code>.</li>
                <li>Open the downloaded file from your notification bar or Downloads folder.</li>
                <li>If prompted, tap <strong>Settings → Allow from this source</strong>, then tap <strong>Install</strong>.</li>
              </ol>
            </div>

            <div className="bg-white dark:bg-[#0b1120] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-[#0891b2] dark:text-cyan-300 flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f172a] dark:text-white">Method 2: Chrome / iPhone Instant App</h3>
              <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal pl-5">
                <li>Open <strong>https://eduyodha.com</strong> in Google Chrome (Android) or Safari (iPhone).</li>
                <li>Tap the browser menu (<strong>⋮</strong> on Chrome or <strong>Share</strong> on Safari).</li>
                <li>Tap <strong>Install app</strong> / <strong>Add to Home screen</strong> for instant app launch.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
