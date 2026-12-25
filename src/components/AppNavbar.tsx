'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Box,
  FolderKanban,
  Layers,
  LogOut,
  Menu,
  PlusCircle,
  X,
} from 'lucide-react';
import { clearAllClientCache } from '@/lib/client-cache';

export function AppNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
      clearAllClientCache();
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const navItems = [
    { href: '/', label: 'Proyek', icon: FolderKanban },
    { href: '/projects/new', label: 'Survei Baru', icon: PlusCircle },
    { href: '/admin/hpl', label: 'Katalog HPL', icon: Layers },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-100 transition hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
            <Box className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold tracking-wide text-white sm:text-base">
              TP Interior Design
            </div>
            <div className="text-[11px] text-slate-400">
              3D HPL Studio &amp; RAB
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="ml-2 flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </nav>

        {/* Mobile Compact Bar: Essential CTA + Hamburger Overflow */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/projects/new"
            className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Survei</span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition hover:bg-slate-800"
            aria-label="Buka menu navigasi"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {menuOpen ? (
        <div className="border-t border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="mt-1 flex items-center gap-2.5 rounded-xl border border-slate-700 px-3.5 py-2.5 text-left text-sm font-medium text-rose-300 transition hover:bg-rose-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar Sesi Tim</span>
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
