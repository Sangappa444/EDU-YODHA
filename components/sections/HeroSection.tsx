'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight, BookOpen, Smartphone, Sparkles, ShieldCheck } from 'lucide-react';

export default function HeroSection() {
  return (
    <section className="relative min-h-[88vh] flex items-center bg-gradient-to-br from-white via-slate-50 to-blue-50/40 dark:from-[#050816] dark:via-[#070d1f] dark:to-[#0c1430] overflow-hidden">
      {/* Antigravity architectural dot-grid & radial aura */}
      <div className="absolute inset-0 antigravity-grid opacity-80 pointer-events-none" aria-hidden="true" />
      <div
        className="absolute -top-32 left-1/4 w-[540px] h-[540px] rounded-full blur-3xl opacity-25 dark:opacity-30 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #3b82f6 0%, #06b6d4 45%, transparent 72%)' }}
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-32 right-1/5 w-[460px] h-[460px] rounded-full blur-3xl opacity-20 dark:opacity-25 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #6366f1 0%, #06b6d4 50%, transparent 72%)' }}
        aria-hidden="true"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center w-full">
        {/* Left Content */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="lg:col-span-7 flex flex-col gap-6"
        >
          {/* Trust badge */}
          <div className="w-fit">
            <span className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-cyan-500/30 shadow-xs text-slate-700 dark:text-slate-200 text-xs font-semibold">
              <img
                src="/vtu-logo.png"
                alt="VTU Belagavi"
                className="w-5 h-5 rounded-full object-contain shrink-0 bg-white"
              />
              <span>MCA LLP &amp; MSME Registered · VTU Internship Approved Company</span>
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight text-slate-900 dark:text-white">
            Launch Your Future With{' '}
            <span className="gradient-text">Education, Tech &amp; VTU Internships</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            EDU YODHA LLP empowers engineering and university students across India with{' '}
            <strong className="text-slate-900 dark:text-white">VTU-aligned industry internships</strong>,{' '}
            instant <strong className="text-slate-900 dark:text-white">Google Drive study notes</strong>, and real-world digital platforms built for modern learners.
          </p>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/internships"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#2563eb] via-[#1d4ed8] to-[#4f46e5] hover:opacity-95 shadow-lg shadow-blue-600/20 dark:shadow-cyan-500/15 transition-all"
            >
              Explore VTU Internships
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/notes"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white text-sm font-bold hover:border-blue-500 dark:hover:border-cyan-400 transition-all"
            >
              <BookOpen className="w-4 h-4 text-[#2563eb] dark:text-cyan-400" />
              Browse Study Notes
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-blue-50/90 dark:bg-cyan-500/10 border border-blue-200 dark:border-cyan-500/30 text-[#1e40af] dark:text-cyan-300 text-sm font-bold hover:bg-blue-100 dark:hover:bg-cyan-500/20 transition-all"
            >
              <Smartphone className="w-4 h-4" />
              Get Android App
            </Link>
          </div>

          {/* Student Quick Highlights */}
          <div className="grid grid-cols-3 gap-3 pt-3 max-w-xl">
            {[
              { title: '12+ Domains', sub: 'Practical Internships' },
              { title: 'Instant Access', sub: 'Automated Drive Notes' },
              { title: 'Official APK', sub: 'Install on Android' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-white/80 dark:bg-slate-900/70 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5"
              >
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{item.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right: Antigravity Orbital Showcase */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.15, ease: 'easeOut' }}
          className="lg:col-span-5 relative flex items-center justify-center"
        >
          <div className="relative w-full max-w-md rounded-3xl bg-white/80 dark:bg-[#0b1120]/85 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-2xl shadow-blue-900/5 dark:shadow-cyan-500/10 space-y-4">
            {/* Top Bar */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <img
                  src="/eduyodha-logo.jpg"
                  alt="EDU YODHA"
                  className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">EDU YODHA Ecosystem</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Built for Engineering Students</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                <Sparkles className="w-3 h-3" /> Live 24/7
              </span>
            </div>

            {/* Interactive Bento Hub Cards */}
            <Link
              href="/internships"
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-400 transition-all group"
            >
              <img src="/vtu-logo.png" alt="VTU" className="w-10 h-10 rounded-xl bg-white p-0.5 object-contain shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-300">
                  VTU Approved Internships
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">AI, ML, Web, Cloud, Cyber Security &amp; more</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-cyan-300 shrink-0" />
            </Link>

            <Link
              href="/notes"
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-400 transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-cyan-500/15 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-[#2563eb] dark:text-cyan-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-300">
                  Instant Study Notes Store
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Immediate Google Drive access after UPI payment</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-cyan-300 shrink-0" />
            </Link>

            <Link
              href="/app"
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-[#0f172a] to-[#1e3a8a] dark:from-blue-950 dark:to-indigo-950 border border-slate-800 dark:border-cyan-500/30 text-white hover:shadow-lg transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-cyan-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold">EDU YODHA Android App (APK)</p>
                <p className="text-xs text-blue-200">Download official v1.0.0 or install PWA</p>
              </div>
              <ArrowRight className="w-4 h-4 text-cyan-300 shrink-0" />
            </Link>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Verified Indian LLP
              </span>
              <Link href="/my-orders" className="font-semibold text-[#1e40af] dark:text-cyan-400 hover:underline">
                Track My Orders →
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
