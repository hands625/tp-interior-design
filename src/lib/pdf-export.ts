'use client';

import { jsPDF } from 'jspdf';
import {
  formatDateIndo,
  formatProjectCode,
  formatRupiah,
} from '@/lib/catalog-presets';
import type { RabSummary } from '@/lib/rab';
import type { ProjectRecord } from '@/types/interior';

interface LoadedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 14;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const PAGE_BOTTOM_LIMIT = PAGE_H - 16;

/**
 * Memuat foto survei menggunakan HTML Image element biasa,
 * lalu mengonversinya ke JPEG data URL melalui canvas agar kompatibel 100% di jsPDF.
 */
async function loadHtmlImageForPdf(url: string): Promise<LoadedImageResult | null> {
  return await new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.88),
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function ensurePageSpace(
  doc: jsPDF,
  currentY: number,
  neededHeight: number,
  projectCode: string,
): number {
  if (currentY + neededHeight <= PAGE_BOTTOM_LIMIT) {
    return currentY;
  }
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`TP INTERIOR DESIGN — Penawaran ${projectCode}`, MARGIN_X, 12);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, 14, PAGE_W - MARGIN_X, 14);
  return 20;
}

export async function exportProjectQuotationPdf(params: {
  project: ProjectRecord;
  rab: RabSummary;
  canvasElement: HTMLCanvasElement | null;
}): Promise<void> {
  const { project, rab, canvasElement } = params;
  const projectCode = formatProjectCode(project.id, project.created_at);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  let y = 16;

  // 1. KOP SURAT
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('TP INTERIOR DESIGN', MARGIN_X, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Spesialis Custom Mebel HPL & Interior Ruangan', MARGIN_X, y + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(180, 83, 9);
  doc.text('SURAT PENAWARAN HARGA (RAB)', PAGE_W - MARGIN_X, y - 1, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`No. Ref: ${projectCode}`, PAGE_W - MARGIN_X, y + 4, {
    align: 'right',
  });
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Tanggal: ${formatDateIndo(new Date().toISOString())}`,
    PAGE_W - MARGIN_X,
    y + 8.5,
    { align: 'right' },
  );

  y += 12;
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.9);
  doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 5;

  // 2. KOTAK IDENTITAS PELANGGAN & RUANGAN
  const addressLines = doc.splitTextToSize(
    project.address?.trim() || '-',
    82,
  ) as string[];
  const infoBoxHeight = Math.max(22, 14 + addressLines.length * 4.2);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, infoBoxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Kepada Yth.', MARGIN_X + 4, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(project.customer_name || '-', MARGIN_X + 4, y + 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`WhatsApp: ${project.customer_phone || '-'}`, MARGIN_X + 4, y + 15.5);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Jenis & Dimensi Ruangan', PAGE_W - MARGIN_X - 4, y + 5.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${project.room_type} (${project.room_dimensions.length} x ${project.room_dimensions.width} x ${project.room_dimensions.height} cm)`,
    PAGE_W - MARGIN_X - 4,
    y + 10.5,
    { align: 'right' },
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(addressLines, PAGE_W - MARGIN_X - 4, y + 15.5, { align: 'right' });

  y += infoBoxHeight + 6;

  // 3. GAMBAR DESAIN 3D LANGSUNG DARI CANVAS THREE.JS
  if (canvasElement && canvasElement.width > 0 && canvasElement.height > 0) {
    try {
      const dataUrl3d = canvasElement.toDataURL('image/png');
      const maxImgW = CONTENT_W;
      const maxImgH = 72;
      const ratio = canvasElement.width / canvasElement.height;
      let drawW = maxImgW;
      let drawH = drawW / ratio;
      if (drawH > maxImgH) {
        drawH = maxImgH;
        drawW = drawH * ratio;
      }

      y = ensurePageSpace(doc, y, drawH + 12, projectCode);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('VISUALISASI DESAIN 3D', MARGIN_X, y);
      y += 3;

      // Bingkai gelap netral agar gambar 3D rapi di tengah
      doc.setFillColor(15, 23, 42);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, drawH + 2, 2, 2, 'FD');

      const offsetX = MARGIN_X + (CONTENT_W - drawW) / 2;
      doc.addImage(dataUrl3d, 'PNG', offsetX, y + 1, drawW, drawH);
      y += drawH + 8;
    } catch {
      // Abaikan jika WebGL canvas tidak tersedia
    }
  }

  // 4. TABEL RINCIAN MODUL MEBEL HPL
  y = ensurePageSpace(doc, y, 22, projectCode);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('RINCIAN MODUL MEBEL HPL', MARGIN_X, y);
  y += 3.5;

  // Lebar kolom total = 182 mm
  const modCols = [
    { title: 'No', width: 10, align: 'center' as const },
    { title: 'Modul Mebel', width: 46, align: 'left' as const },
    { title: 'Ukuran (P×L×T)', width: 34, align: 'left' as const },
    { title: 'Motif HPL', width: 46, align: 'left' as const },
    { title: 'Volume', width: 17, align: 'right' as const },
    { title: 'Subtotal', width: 29, align: 'right' as const },
  ];

  const drawModuleTableHeader = (startY: number) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(MARGIN_X, startY, CONTENT_W, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);

    let cx = MARGIN_X;
    for (const col of modCols) {
      const tx =
        col.align === 'right'
          ? cx + col.width - 2
          : col.align === 'center'
            ? cx + col.width / 2
            : cx + 2;
      doc.text(col.title, tx, startY + 5, { align: col.align });
      cx += col.width;
    }
    return startY + 7.5;
  };

  y = drawModuleTableHeader(y);

  if (rab.moduleRows.length === 0) {
    doc.setDrawColor(203, 213, 225);
    doc.rect(MARGIN_X, y, CONTENT_W, 9, 'S');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada modul mebel yang ditambahkan.', PAGE_W / 2, y + 6, {
      align: 'center',
    });
    y += 13;
  } else {
    rab.moduleRows.forEach((row, idx) => {
      const labelText = row.variant ? `${row.label} (${row.variant})` : row.label;
      const hplText = `${row.hplCode} - ${row.hplName}`;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const labelLines = doc.splitTextToSize(labelText, modCols[1].width - 4) as string[];
      const hplLines = doc.splitTextToSize(hplText, modCols[3].width - 4) as string[];
      const lineCount = Math.max(labelLines.length, hplLines.length, 1);
      const rowH = Math.max(7.5, lineCount * 4 + 3.5);

      if (y + rowH > PAGE_BOTTOM_LIMIT) {
        y = ensurePageSpace(doc, y, rowH + 10, projectCode);
        y = drawModuleTableHeader(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
      }

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'S');

      // Garis vertikal antar kolom
      let vx = MARGIN_X;
      for (let c = 0; c < modCols.length - 1; c++) {
        vx += modCols[c].width;
        doc.line(vx, y, vx, y + rowH);
      }

      doc.setTextColor(15, 23, 42);
      let cx = MARGIN_X;

      doc.text(String(idx + 1), cx + modCols[0].width / 2, y + 4.8, {
        align: 'center',
      });
      cx += modCols[0].width;

      doc.setFont('helvetica', 'bold');
      doc.text(labelLines, cx + 2, y + 4.8);
      cx += modCols[1].width;

      doc.setFont('helvetica', 'normal');
      doc.text(row.dimensionsText, cx + 2, y + 4.8);
      cx += modCols[2].width;

      doc.text(hplLines, cx + 2, y + 4.8);
      cx += modCols[3].width;

      doc.text(`${row.meters} ${row.unitLabel}`, cx + modCols[4].width - 2, y + 4.8, {
        align: 'right',
      });
      cx += modCols[4].width;

      doc.setFont('helvetica', 'bold');
      doc.text(formatRupiah(row.subtotal), cx + modCols[5].width - 2, y + 4.8, {
        align: 'right',
      });

      y += rowH;
    });
    y += 6;
  }

  // 5. TABEL AKSESORIS & PEKERJAAN TAMBAHAN
  y = ensurePageSpace(doc, y, 22, projectCode);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('AKSESORIS & PEKERJAAN TAMBAHAN', MARGIN_X, y);
  y += 3.5;

  const accCols = [
    { title: 'Item Aksesoris', width: 84, align: 'left' as const },
    { title: 'Jumlah', width: 28, align: 'center' as const },
    { title: 'Harga Satuan', width: 35, align: 'right' as const },
    { title: 'Subtotal', width: 35, align: 'right' as const },
  ];

  const drawAccessoryHeader = (startY: number) => {
    doc.setFillColor(30, 41, 59);
    doc.rect(MARGIN_X, startY, CONTENT_W, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);

    let cx = MARGIN_X;
    for (const col of accCols) {
      const tx =
        col.align === 'right'
          ? cx + col.width - 2
          : col.align === 'center'
            ? cx + col.width / 2
            : cx + 2;
      doc.text(col.title, tx, startY + 5, { align: col.align });
      cx += col.width;
    }
    return startY + 7.5;
  };

  y = drawAccessoryHeader(y);

  if (rab.accessoryRows.length === 0) {
    doc.setDrawColor(203, 213, 225);
    doc.rect(MARGIN_X, y, CONTENT_W, 8.5, 'S');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Tidak ada aksesoris tambahan.', PAGE_W / 2, y + 5.5, {
      align: 'center',
    });
    y += 12;
  } else {
    rab.accessoryRows.forEach((acc, idx) => {
      const rowH = 7.5;
      if (y + rowH > PAGE_BOTTOM_LIMIT) {
        y = ensurePageSpace(doc, y, rowH + 10, projectCode);
        y = drawAccessoryHeader(y);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
      }

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'S');

      let vx = MARGIN_X;
      for (let c = 0; c < accCols.length - 1; c++) {
        vx += accCols[c].width;
        doc.line(vx, y, vx, y + rowH);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);

      let cx = MARGIN_X;
      doc.text(acc.label, cx + 2, y + 5);
      cx += accCols[0].width;

      doc.text(`${acc.qty} ${acc.unitLabel}`, cx + accCols[1].width / 2, y + 5, {
        align: 'center',
      });
      cx += accCols[1].width;

      doc.text(formatRupiah(acc.unitPrice), cx + accCols[2].width - 2, y + 5, {
        align: 'right',
      });
      cx += accCols[2].width;

      doc.setFont('helvetica', 'bold');
      doc.text(formatRupiah(acc.subtotal), cx + accCols[3].width - 2, y + 5, {
        align: 'right',
      });

      y += rowH;
    });
    y += 6;
  }

  // 6. KOTAK RINGKASAN TOTAL RAB
  y = ensurePageSpace(doc, y, 28, projectCode);
  const boxW = 88;
  const boxX = PAGE_W - MARGIN_X - boxW;
  const boxH = 24;

  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.6);
  doc.roundedRect(boxX, y, boxW, boxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Total Mebel (${rab.totalModulesMeters} m)`, boxX + 4, y + 6);
  doc.text(formatRupiah(rab.totalModulesCost), boxX + boxW - 4, y + 6, {
    align: 'right',
  });

  doc.text('Total Aksesoris', boxX + 4, y + 11);
  doc.text(formatRupiah(rab.totalAccessoriesCost), boxX + boxW - 4, y + 11, {
    align: 'right',
  });

  doc.setDrawColor(252, 211, 77);
  doc.setLineWidth(0.3);
  doc.line(boxX + 4, y + 14, boxX + boxW - 4, y + 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('ESTIMASI TOTAL RAB', boxX + 4, y + 20);
  doc.setTextColor(180, 83, 9);
  doc.text(formatRupiah(rab.grandTotal), boxX + boxW - 4, y + 20, {
    align: 'right',
  });

  y += boxH + 8;

  // 7. FOTO SURVEI LOKASI (HTML Image Element -> doc.addImage)
  const photoUrls = (project.survey_photos ?? []).slice(0, 4);
  if (photoUrls.length > 0) {
    const loadedPhotos = (
      await Promise.all(photoUrls.map((url) => loadHtmlImageForPdf(url)))
    ).filter((item): item is LoadedImageResult => Boolean(item));

    if (loadedPhotos.length > 0) {
      y = ensurePageSpace(doc, y, 56, projectCode);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text('DOKUMENTASI FOTO SURVEI LOKASI', MARGIN_X, y);
      y += 4;

      const gap = 4;
      const cellW = (CONTENT_W - gap) / 2;
      const cellH = 44;

      for (let i = 0; i < loadedPhotos.length; i += 2) {
        y = ensurePageSpace(doc, y, cellH + 4, projectCode);

        for (let j = 0; j < 2 && i + j < loadedPhotos.length; j++) {
          const photo = loadedPhotos[i + j];
          const cellX = MARGIN_X + j * (cellW + gap);

          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.25);
          doc.roundedRect(cellX, y, cellW, cellH, 1.5, 1.5, 'FD');

          const ratio = photo.width / photo.height;
          let drawW = cellW - 2;
          let drawH = drawW / ratio;
          if (drawH > cellH - 2) {
            drawH = cellH - 2;
            drawW = drawH * ratio;
          }
          const imgX = cellX + (cellW - drawW) / 2;
          const imgY = y + (cellH - drawH) / 2;

          doc.addImage(photo.dataUrl, 'JPEG', imgX, imgY, drawW, drawH);
        }

        y += cellH + 4;
      }
    }
  }

  // 8. CATATAN KAKI PENAWARAN
  y = ensurePageSpace(doc, y, 14, projectCode);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const noteLines = doc.splitTextToSize(
    'Catatan: Estimasi biaya pada surat penawaran ini dihitung berdasarkan ukuran survei awal dan pilihan motif HPL. Harga final akan dikonfirmasi ulang setelah pengukuran teknis pra-produksi.',
    CONTENT_W,
  ) as string[];
  doc.text(noteLines, MARGIN_X, y);

  doc.save(`Penawaran-${projectCode}.pdf`);
}
