'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Box, KeyRound, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      showToast('Masukkan PIN tim terlebih dahulu.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'PIN tidak valid.');
      }

      showToast('Berhasil masuk ke Studio TP Interior Design.', 'success');
      router.replace('/');
      router.refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal masuk.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
            <Box className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">TP Interior Design</h1>
            <p className="text-xs text-slate-400">
              Akses Tim Survei, Studio 3D &amp; Admin HPL
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              PIN Akses Tim
            </span>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukkan PIN tim..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pr-4 pl-10 text-sm tracking-widest text-white placeholder:tracking-normal placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            <span>{submitting ? 'Memeriksa PIN...' : 'Masuk Studio'}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
          Tautan preview pelanggan (<span className="text-slate-300">/preview/[id]</span>) tetap dapat dibuka langsung oleh klien tanpa PIN.
        </p>
      </div>
    </main>
  );
}
