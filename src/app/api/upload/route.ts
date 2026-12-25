import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import { extractBucketPath, getSupabaseAdmin } from '@/lib/supabase-server';

const ALLOWED_BUCKETS = ['survey-photos', 'hpl-textures'] as const;
type AllowedBucket = (typeof ALLOWED_BUCKETS)[number];

const ALLOWED_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB batas server setelah kompresi client

export async function POST(req: NextRequest) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const bucketRaw = String(formData.get('bucket') ?? '');
    const folderRaw = String(formData.get('folder') ?? 'general').replace(
      /[^a-zA-Z0-9_-]/g,
      '',
    );

    if (!ALLOWED_BUCKETS.includes(bucketRaw as AllowedBucket)) {
      return NextResponse.json(
        { error: 'Bucket tujuan tidak valid.' },
        { status: 400 },
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'File gambar tidak ditemukan.' },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: 'Format gambar harus WebP, JPEG, atau PNG.' },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran file melebihi batas 1 MB.' },
        { status: 400 },
      );
    }

    const ext =
      file.type === 'image/webp'
        ? 'webp'
        : file.type === 'image/png'
          ? 'png'
          : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storagePath = `${folderRaw || 'general'}/${fileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const supabase = getSupabaseAdmin();
    const { error: uploadError } = await supabase.storage
      .from(bucketRaw)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabase.storage
      .from(bucketRaw)
      .getPublicUrl(storagePath);

    return NextResponse.json(
      {
        url: urlData.publicUrl,
        path: storagePath,
        sizeBytes: file.size,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal mengunggah gambar.' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { url?: string; bucket?: string };
    const bucketRaw = String(body?.bucket ?? 'survey-photos');
    if (!ALLOWED_BUCKETS.includes(bucketRaw as AllowedBucket)) {
      return NextResponse.json({ error: 'Bucket tidak valid.' }, { status: 400 });
    }

    const path = extractBucketPath(String(body?.url ?? ''), bucketRaw);
    if (!path) {
      return NextResponse.json({ error: 'Path file tidak valid.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage.from(bucketRaw).remove([path]);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus file.' },
      { status: 500 },
    );
  }
}
