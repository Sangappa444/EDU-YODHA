'use client';

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogIn, LogOut, Package, BookOpen, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudentSessionUser {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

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
  const [studentUser, setStudentUser] = useState<StudentSessionUser | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const loadStudentSession = useCallback(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; user?: StudentSessionUser | null }) => {
        setStudentUser(data.authenticated && data.user ? data.user : null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; user?: StudentSessionUser | null }) => {
        if (!cancelled) {
          setStudentUser(data.authenticated && data.user ? data.user : null);
        }
      })
      .catch(() => {});

    const onAuthChanged = () => {
      loadStudentSession();
    };
    window.addEventListener("eduyodha-auth-changed", onAuthChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("eduyodha-auth-changed", onAuthChanged);
    };
  }, [loadStudentSession, pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleStudentLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setStudentUser(null);
    setUserMenuOpen(false);
    setMobileOpen(false);
    window.dispatchEvent(new Event("eduyodha-auth-changed"));
  }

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
            ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-slate-100"
            : "bg-white/90 backdrop-blur-sm border-b border-slate-100/70"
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
                <span className="text-xl font-extrabold text-slate-900 tracking-tight leading-none">
                  EDU{" "}
                  <span className="text-[#1e40af]">YODHA</span>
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
                      "px-2.5 py-2 rounded-md text-sm font-medium transition-colors duration-200 whitespace-nowrap",
                      isActive
                        ? "text-[#1e40af] bg-blue-50 font-semibold"
                        : "text-slate-600 hover:text-[#0f172a] hover:bg-slate-50"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            {/* Desktop CTA */}
            <div className="hidden lg:flex items-center gap-2.5">
              {studentUser ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors"
                  >
                    {studentUser.picture ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={studentUser.picture}
                        alt={studentUser.name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#1e40af] text-white text-xs font-bold flex items-center justify-center">
                        {(studentUser.name || studentUser.email).slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[100px] truncate">
                      {(studentUser.name || "Student").split(" ")[0]}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 z-50">
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">{studentUser.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{studentUser.email}</p>
                      </div>
                      <Link
                        href="/my-orders"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Package className="w-3.5 h-3.5 text-[#1e40af]" /> My Orders &amp; Notes
                      </Link>
                      <Link
                        href="/notes"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> Study Notes
                      </Link>
                      <button
                        type="button"
                        onClick={handleStudentLogout}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 border-t border-slate-100 mt-1"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-[#1e40af] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In
                </Link>
              )}
              <Link
                href="/internships"
                prefetch={false}
                className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#0f172a] hover:bg-[#1e293b] transition-all duration-200 shadow-sm hover:shadow-md"
              >
                Explore Our Programs
              </Link>
            </div>

            {/* Mobile Hamburger */}
            <div className="lg:hidden flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 hover:text-[#0f172a] hover:bg-slate-100 transition-colors"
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
            "absolute top-0 right-0 h-full w-72 max-w-full bg-white shadow-2xl transition-transform duration-300 ease-out flex flex-col",
            mobileOpen ? "translate-x-0" : "translate-x-full"
          )}
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <span className="text-lg font-extrabold text-[#0f172a] tracking-tight">
              EDU <span className="text-[#1e40af]">YODHA</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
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
                      ? "text-[#1e40af] bg-blue-50 font-semibold"
                      : "text-slate-700 hover:text-[#0f172a] hover:bg-slate-50"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile CTA */}
          <div className="px-4 py-5 border-t border-slate-100 space-y-2.5">
            {studentUser ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center gap-2.5">
                  {studentUser.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={studentUser.picture}
                      alt={studentUser.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#1e40af] text-white text-xs font-bold flex items-center justify-center">
                      {(studentUser.name || studentUser.email).slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{studentUser.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{studentUser.email}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    href="/my-orders"
                    className="flex-1 text-center py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    My Orders
                  </Link>
                  <button
                    type="button"
                    onClick={handleStudentLogout}
                    className="px-3 py-1.5 rounded-lg bg-red-50 text-xs font-semibold text-red-600"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                prefetch={false}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg text-sm font-semibold text-[#1e40af] bg-blue-50 border border-blue-200"
              >
                <LogIn className="w-4 h-4" /> Sign In with Google
              </Link>
            )}
            <Link
              href="/internships"
              prefetch={false}
              className="flex items-center justify-center w-full px-4 py-3 rounded-lg text-sm font-semibold text-white bg-[#0f172a] hover:bg-[#1e293b] transition-all duration-200"
            >
              Explore Our Programs
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
