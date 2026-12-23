"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import SignInModal from "@/app/design/auth/SignInModal";

export default function Header() {
  const pathname = usePathname();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [animateMobileMenu, setAnimateMobileMenu] = useState(false);

  useEffect(() => {
    if (isMobileMenuOpen) {
      setShowMobileMenu(true);
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      const timer = setTimeout(() => setAnimateMobileMenu(true), 20);
      return () => clearTimeout(timer);
    } else {
      setAnimateMobileMenu(false);
      const timer = setTimeout(() => {
        setShowMobileMenu(false);
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isMobileMenuOpen]);

  // Cleanup overflow on unmount
  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

  // Hide public landing header entirely when on dashboard/admin pages (placed AFTER all hooks to prevent React hook order violation)
  if (
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/users") ||
    pathname?.startsWith("/profile") ||
    pathname?.startsWith("/projects") ||
    pathname?.startsWith("/pages_link/auth_done")
  ) {
    return null;
  }

  const isActive = (path: string) => pathname === path;

  return (
    <>
      {/* Header with rounded bottom (inner) corners */}
      <header className="w-full border-b border-zinc-800 bg-black/90 backdrop-blur-md sticky top-0 z-50 text-white font-sans rounded-b-2xl shadow-lg">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Brand / Logo */}
          <Link
            href="/"
            className="font-semibold text-lg sm:text-xl tracking-tight text-white hover:text-zinc-300 transition-colors flex items-center gap-3 cursor-pointer"
          >
            <img
              src="/favicon.webp"
              alt="Bengal Admin Logo"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="w-10 h-10 object-contain select-none"
            />
            Bengal Admin
          </Link>

          {/* Desktop Navigation Link Buttons strictly following README.md link specs */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            <Link
              href="/features"
              className={`transition-colors text-sm font-medium cursor-pointer ${
                isActive("/features")
                  ? "text-[#1D4ED8]"
                  : "text-[#999999] hover:text-[#1a44c7]"
              }`}
            >
              Features
            </Link>
            <Link
              href="/docs"
              className={`transition-colors text-sm font-medium cursor-pointer ${
                isActive("/docs")
                  ? "text-[#1D4ED8]"
                  : "text-[#999999] hover:text-[#1a44c7]"
              }`}
            >
              Docs
            </Link>
          </nav>

          {/* Right Actions: Sign In Button & Mobile Hamburger */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsLoginModalOpen(true)}
              className="px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md bg-[#1D4ED8] hover:bg-[#1a44c7] text-white transition-colors shadow-sm cursor-pointer"
            >
              Sign In
            </button>

            {/* Mobile Hamburger Button with pointer cursor */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-md text-[#E0E0E0] hover:text-[#FFFFFF] hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="Toggle Menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6 text-[#E0E0E0]" />
              ) : (
                <Menu className="w-6 h-6 text-[#E0E0E0]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer with rounded left (inner) corners and smooth slide animation */}
      {showMobileMenu && (
        <div
          className={`fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden transition-opacity duration-300 ease-in-out ${
            animateMobileMenu ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            className={`absolute top-16 right-0 w-72 bg-black border-l border-zinc-800 h-[calc(100vh-4rem)] p-6 space-y-6 shadow-2xl flex flex-col transform transition-transform duration-300 ease-out rounded-l-2xl ${
              animateMobileMenu ? "translate-x-0" : "translate-x-full"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="flex flex-col space-y-6 pt-4">
              <Link
                href="/features"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`text-lg font-medium transition-colors cursor-pointer ${
                  isActive("/features")
                    ? "text-[#1D4ED8]"
                    : "text-[#999999] hover:text-[#1a44c7]"
                }`}
              >
                Features
              </Link>
              <Link
                href="/docs"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`text-lg font-medium transition-colors cursor-pointer ${
                  isActive("/docs")
                    ? "text-[#1D4ED8]"
                    : "text-[#999999] hover:text-[#1a44c7]"
                }`}
              >
                Docs
              </Link>
            </nav>
          </div>
        </div>
      )}

      {/* Sign-In Popup Modal */}
      <SignInModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </>
  );
}
