import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import { extractBucketPath, getSupabaseAdmin } from '@/lib/supabase-server';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      brand?: string;
      code?: string;
      name?: string;
      category?: string;
      price_per_meter?: number;
      texture_url?: string | null;
    };

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from('hpl_catalog')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: 'Item HPL tidak ditemukan.' },
        { status: 404 },
      );
    }

    const updates: Record<string, unknown> = {};
    if (body.brand !== undefined) {
      updates.brand = String(body.brand).trim().slice(0, 50) || 'Taco';
    }
    if (body.code !== undefined) {
      updates.code = String(body.code).trim().toUpperCase().slice(0, 50);
    }
    if (body.name !== undefined) {
      updates.name = String(body.name).trim().slice(0, 100);
    }
    if (body.category !== undefined) {
      updates.category = String(body.category).trim().slice(0, 50) || 'Woodgrain';
    }
    if (body.price_per_meter !== undefined) {
      updates.price_per_meter = Math.max(0, Math.round(Number(body.price_per_meter) || 0));
    }
    if (body.texture_url !== undefined) {
      updates.texture_url = body.texture_url ? String(body.texture_url).trim() : null;
    }

    const { data, error } = await supabase
      .from('hpl_catalog')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (
      body.texture_url !== undefined &&
      existing.texture_url &&
      existing.texture_url !== body.texture_url
    ) {
      const oldPath = extractBucketPath(existing.texture_url, 'hpl-textures');
      if (oldPath) {
        await supabase.storage.from('hpl-textures').remove([oldPath]);
      }
    }

    return NextResponse.json({ item: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memperbarui HPL.' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: existing } = await supabase
      .from('hpl_catalog')
      .select('texture_url')
      .eq('id', id)
      .single();

    const { error } = await supabase.from('hpl_catalog').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (existing?.texture_url) {
      const path = extractBucketPath(existing.texture_url, 'hpl-textures');
      if (path) {
        await supabase.storage.from('hpl-textures').remove([path]);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus HPL.' },
      { status: 500 },
    );
  }
}
