import Link from 'next/link';
import { ShieldCheck, Building2, Award, ArrowRight, Smartphone, ExternalLink } from 'lucide-react';

export default function VtuRecognitionSection() {
  return (
    <section className="py-16 lg:py-20 bg-slate-50/80 dark:bg-[#070b19] border-y border-slate-200/80 dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-[#0b1120] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="grid lg:grid-cols-12 items-center">
            {/* Left: Official Logos & Recognition Header */}
            <div className="lg:col-span-5 bg-gradient-to-br from-[#0f172a] via-[#111c3a] to-[#172554] text-white p-8 lg:p-10 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-4 mb-6">
                  <div className="bg-white rounded-xl p-1.5 shadow-sm">
                    <img
                      src="/eduyodha-logo.jpg"
                      alt="EDU YODHA LLP Official Logo"
                      className="w-14 h-14 object-contain"
                    />
                  </div>
                  <span className="text-slate-400 text-lg font-bold">×</span>
                  <div className="bg-white rounded-xl p-1.5 shadow-sm">
                    <img
                      src="/vtu-logo.png"
                      alt="Visvesvaraya Technological University (VTU) Belagavi Emblem"
                      className="w-14 h-14 object-contain rounded-lg"
                    />
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300 bg-cyan-500/10 border border-cyan-400/30 px-3 py-1 rounded-full mb-4">
                  <ShieldCheck className="w-3.5 h-3.5" /> Official Company &amp; VTU Partner
                </span>

                <h2 className="text-2xl sm:text-3xl font-bold leading-snug mb-3">
                  VTU Internship Portal Approved Company
                </h2>
                <p className="text-slate-300 text-sm leading-relaxed">
                  EDU YODHA LLP is an officially registered Indian Limited Liability Partnership listed on the Visvesvaraya Technological University (VTU) Internship Portal, empowering engineering students across Karnataka with structured internships and study resources.
                </p>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-800 flex flex-wrap gap-3">
                <Link
                  href="/internships"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                >
                  Explore VTU Internships <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="https://vtu.internyet.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
                >
                  VTU Internship Portal <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Right: 3 Official Pillars + Mobile App Callout */}
            <div className="lg:col-span-7 p-8 lg:p-10 space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 p-4">
                  <Award className="w-6 h-6 text-[#1e40af] dark:text-cyan-400 mb-2.5" />
                  <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-1">VTU Approved Provider</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Approved internship host on VTU Internyet supporting 12 industry-aligned technical domains.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4">
                  <Building2 className="w-6 h-6 text-[#0f172a] dark:text-indigo-400 mb-2.5" />
                  <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-1">MCA Registered LLP</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Legally incorporated under Ministry of Corporate Affairs, Govt. of India, based in Bengaluru.
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 p-4">
                  <ShieldCheck className="w-6 h-6 text-emerald-700 dark:text-emerald-400 mb-2.5" />
                  <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-1">MSME Registered</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Officially registered under India&apos;s MSME enterprise framework for skill &amp; EdTech delivery.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-gradient-to-r from-slate-900 to-[#1e3a8a] dark:from-slate-900 dark:to-indigo-950 border border-slate-800 text-white p-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center flex-shrink-0">
                    <Smartphone className="w-5 h-5 text-cyan-300" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">EDU YODHA Official Android App</p>
                    <p className="text-xs text-blue-100">
                      Access study notes, track My Orders, and explore VTU internships from your phone.
                    </p>
                  </div>
                </div>
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#0f172a] hover:bg-blue-50 text-xs font-bold whitespace-nowrap transition-colors"
                >
                  Get APK / App <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
