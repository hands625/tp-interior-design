import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('hpl_catalog')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ items: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat katalog HPL.' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      brand?: string;
      code?: string;
      name?: string;
      category?: string;
      price_per_meter?: number;
      texture_url?: string | null;
    };

    const brand = String(body.brand ?? 'Taco').trim().slice(0, 50) || 'Taco';
    const code = String(body.code ?? '').trim().toUpperCase().slice(0, 50);
    const name = String(body.name ?? '').trim().slice(0, 100);
    const category = String(body.category ?? 'Woodgrain').trim().slice(0, 50) || 'Woodgrain';
    const pricePerMeter = Math.max(0, Math.round(Number(body.price_per_meter) || 0));
    const textureUrl = body.texture_url ? String(body.texture_url).trim() : null;

    if (!code || !name) {
      return NextResponse.json(
        { error: 'Kode dan nama motif HPL wajib diisi.' },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('hpl_catalog')
      .insert({
        brand,
        code,
        name,
        category,
        price_per_meter: pricePerMeter,
        texture_url: textureUrl,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menambah motif HPL.' },
      { status: 500 },
    );
  }
}
