import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function CtaBanner() {
  return (
    <section className="relative bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#0891b2] dark:from-[#0b1120] dark:via-[#172554] dark:to-[#0e7490] py-20 overflow-hidden">
      <div className="absolute inset-0 antigravity-grid opacity-30 pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl lg:text-4xl font-bold text-white mb-4">
          Ready to Build Your Future?
        </h2>
        <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
          Explore VTU-aligned internship programs, instant study notes, and our Android mobile app at EDU YODHA.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/internships"
            className="inline-flex items-center gap-2 bg-white text-[#1e40af] font-bold px-8 py-4 rounded-xl hover:bg-blue-50 transition-colors duration-200 shadow-lg"
          >
            Get Started Today
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 bg-white/10 border border-white/25 text-white font-bold px-7 py-4 rounded-xl hover:bg-white/20 transition-colors duration-200"
          >
            Download Official APK
          </Link>
        </div>
      </div>
    </section>
  );
}
