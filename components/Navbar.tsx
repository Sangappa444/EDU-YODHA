'use client';

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "./ThemeToggle";

interface NavLink {
  label: string;
  href: string;
}

const navLinks: NavLink[] = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Our Services", href: "/services" },
  { label: "Internships", href: "/internships" },
  { label: "Career Guide", href: "/career-guide" },
  { label: "Study Notes", href: "/notes" },
  { label: "Get App", href: "/app" },
  { label: "Learning", href: "/learning" },
  { label: "Careers", href: "/careers" },
  { label: "Contact Us", href: "/contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-all duration-300",
          scrolled
            ? "bg-white/90 dark:bg-[#050816]/90 backdrop-blur-xl shadow-sm border-b border-slate-200/70 dark:border-slate-800/80"
            : "bg-white/75 dark:bg-[#050816]/75 backdrop-blur-md border-b border-transparent dark:border-slate-900/60"
        )}
      >
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-18">
            {/* Logo */}
            <Link
              href="/"
              prefetch={false}
              className="flex items-center gap-2.5 group flex-shrink-0"
              aria-label="EDU YODHA LLP Home"
            >
              <img
                src="/eduyodha-logo.jpg"
                alt="EDU YODHA LLP"
                className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shadow-sm"
              />
              <div className="relative">
                <span className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                  EDU{" "}
                  <span className="text-[#1e40af] dark:text-[#60a5fa]">YODHA</span>
                </span>
                {/* Gradient dot accent */}
                <span
                  className="absolute -top-0.5 -right-2.5 w-2 h-2 rounded-full"
                  style={{
                    background: "linear-gradient(135deg, #1e40af, #06b6d4)",
                  }}
                  aria-hidden="true"
                />
              </div>
            </Link>

            {/* Desktop Nav Links */}
            <div className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname === link.href || pathname.startsWith(link.href + "/");
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={false}
                    className={cn(
                      "px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors duration-200 whitespace-nowrap",
                      isActive
                        ? "text-[#1e40af] dark:text-cyan-300 bg-blue-50 dark:bg-blue-950/70 font-semibold"
                        : "text-slate-600 dark:text-slate-300 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            {/* Desktop CTA + Theme Toggle */}
            <div className="hidden lg:flex items-center gap-2">
              <ThemeToggle />
              <Link
                href="/internships"
                prefetch={false}
                className="inline-flex items-center px-4 py-2 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-[#2563eb] via-[#1d4ed8] to-[#4f46e5] hover:opacity-95 transition-all duration-200 shadow-sm hover:shadow-blue-500/25 whitespace-nowrap"
              >
                Explore Programs
              </Link>
            </div>

            {/* Mobile Hamburger + Theme Toggle */}
            <div className="lg:hidden flex items-center gap-1">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
              >
                {mobileOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        className={cn(
          "fixed inset-0 z-40 lg:hidden transition-opacity duration-300",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden={!mobileOpen}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />

        {/* Slide-in Panel */}
        <div
          id="mobile-menu"
          className={cn(
            "absolute top-0 right-0 h-full w-72 max-w-full bg-white dark:bg-[#0f172a] shadow-2xl transition-transform duration-300 ease-out flex flex-col",
            mobileOpen ? "translate-x-0" : "translate-x-full"
          )}
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <span className="text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              EDU <span className="text-[#1e40af]">YODHA</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href || pathname.startsWith(link.href + "/");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={false}
                  className={cn(
                    "flex items-center px-3 py-3 rounded-lg text-sm font-medium transition-colors duration-200",
                    isActive
                      ? "text-[#1e40af] bg-blue-50 dark:bg-blue-950 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile CTA */}
          <div className="px-4 py-5 border-t border-slate-100 dark:border-slate-800">
            <Link
              href="/internships"
              prefetch={false}
              className="flex items-center justify-center w-full px-4 py-3 rounded-lg text-sm font-semibold text-white bg-[#0f172a] dark:bg-[#1e40af] hover:bg-[#1e293b] dark:hover:bg-[#1e3a8a] transition-all duration-200"
            >
              Explore Our Programs
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
