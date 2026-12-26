'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Loader2,
  PenTool,
  RotateCcw,
  Save,
  Trash2,
  Type,
} from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { uploadCompressedSketchImage } from '@/lib/image-upload';

interface HandSketchCanvasProps {
  projectFolder: string;
  onSketchSaved: (url: string) => void;
}

type SketchTool = 'black' | 'red' | 'eraser' | 'text';

const CANVAS_W = 1000;
const CANVAS_H = 700;

function drawDraftingBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Grid bantu tipis ala kertas gambar teknik
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CANVAS_W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_H);
    ctx.stroke();
  }
  for (let y = 0; y <= CANVAS_H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
    ctx.stroke();
  }
}

export function HandSketchCanvas({
  projectFolder,
  onSketchSaved,
}: HandSketchCanvasProps) {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [tool, setTool] = useState<SketchTool>('black');
  const [labelText, setLabelText] = useState('240 cm');
  const [showTextPrompt, setShowTextPrompt] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [saving, setSaving] = useState(false);

  const pushSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [...historyRef.current.slice(-19), snap];
    setCanUndo(historyRef.current.length > 1);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawDraftingBackground(ctx);
    historyRef.current = [ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)];
    setCanUndo(false);
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const stampLabelAt = (x: number, y: number, text: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !text.trim()) return;

    const clean = text.trim();
    ctx.font = 'bold 26px sans-serif';
    const metrics = ctx.measureText(clean);
    const padX = 12;
    const boxW = metrics.width + padX * 2;
    const boxH = 38;
    const bx = Math.min(Math.max(10, x - boxW / 2), CANVAS_W - boxW - 10);
    const by = Math.min(Math.max(10, y - boxH / 2), CANVAS_H - boxH - 10);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = '#dc2626';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, bx + padX, by + boxH / 2 + 1);

    pushSnapshot();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pt = getCanvasPoint(e);

    if (tool === 'text') {
      stampLabelAt(pt.x, pt.y, labelText || '100 cm');
      setTool('black');
      setShowTextPrompt(false);
      showToast('Label ukuran ditempelkan pada sketsa.', 'success');
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = pt;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle =
      tool === 'red' ? '#dc2626' : tool === 'eraser' ? '#ffffff' : '#0f172a';
    ctx.lineWidth = tool === 'eraser' ? 26 : tool === 'red' ? 4 : 5;

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPointRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Abaikan jika capture sudah lepas
    }
    pushSnapshot();
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    historyRef.current.pop();
    const prevSnap = historyRef.current[historyRef.current.length - 1];
    if (prevSnap) {
      ctx.putImageData(prevSnap, 0, 0);
    }
    setCanUndo(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawDraftingBackground(ctx);
    pushSnapshot();
  };

  const handleSaveSketch = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) throw new Error('Gagal membaca gambar sketsa.');

      const result = await uploadCompressedSketchImage(blob, projectFolder);
      const kb = Math.max(1, Math.round(result.sizeBytes / 1024));
      onSketchSaved(result.url);
      showToast(
        `Sketsa tangan disimpan (${kb} KB WebP) & masuk dokumentasi PDF!`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan sketsa.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      {/* Toolbar Sketsa Tangan */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTool('black');
              setShowTextPrompt(false);
            }}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              tool === 'black'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-950 text-slate-300'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Pena Hitam</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('red');
              setShowTextPrompt(false);
            }}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              tool === 'red'
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'border-slate-700 bg-slate-950 text-rose-300'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Pena Merah</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('eraser');
              setShowTextPrompt(false);
            }}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
              tool === 'eraser'
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-950 text-slate-300'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Hapus</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowTextPrompt((prev) => !prev);
              setTool('text');
            }}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              tool === 'text' || showTextPrompt
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-950 text-slate-200'
            }`}
          >
            <Type className="h-3.5 w-3.5 text-emerald-400" />
            <span>Label Ukuran</span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-rose-300 transition hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveSketch}
          className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Simpan Sketsa ke PDF</span>
        </button>
      </div>

      {/* Bar Input Label Teks Ukuran */}
      {showTextPrompt || tool === 'text' ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-emerald-500/30 bg-emerald-950/40 px-3 py-2 text-xs">
          <span className="font-semibold text-emerald-300">
            Ketik ukuran lalu ketuk lokasi di gambar:
          </span>
          <input
            type="text"
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            placeholder="Contoh: 240 cm"
            className="w-32 rounded-lg border border-emerald-500/40 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              stampLabelAt(CANVAS_W / 2, CANVAS_H / 2, labelText || '100 cm');
              setTool('black');
              setShowTextPrompt(false);
            }}
            className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950"
          >
            Tempel di Tengah
          </button>
        </div>
      ) : null}

      {/* Kanvas Menggambar Jari */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-slate-950 p-2">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="max-h-full max-w-full cursor-crosshair rounded-xl border border-slate-700 bg-white shadow-lg"
        />
      </div>
    </div>
  );
}
