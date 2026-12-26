import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import {
  normalizeWaNumber,
  PROJECT_STATUSES,
  ROOM_TYPES,
} from '@/lib/catalog-presets';
import { calculateRabSummary, sanitizeAccessoriesState } from '@/lib/rab';
import { constrainAndSnapModule } from '@/lib/spatial';
import { extractBucketPath, getSupabaseAdmin } from '@/lib/supabase-server';
import type {
  AccessoriesState,
  DesignModule,
  HplItem,
  ProjectStatus,
  RoomDimensions,
  RoomType,
} from '@/types/interior';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan.' },
        { status: 404 },
      );
    }

    return NextResponse.json({ item: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat proyek.' },
      { status: 500 },
    );
  }
}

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
      customer_name?: string;
      customer_phone?: string;
      address?: string;
      room_type?: RoomType;
      status?: ProjectStatus;
      room_dimensions?: RoomDimensions;
      survey_photos?: string[];
      design_data?: DesignModule[];
      accessories?: Partial<AccessoriesState>;
    };

    const supabase = getSupabaseAdmin();
    const [{ data: existing, error: fetchError }, { data: hplRows }] =
      await Promise.all([
        supabase.from('projects').select('*').eq('id', id).single(),
        supabase.from('hpl_catalog').select('*'),
      ]);

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan.' },
        { status: 404 },
      );
    }

    const nextDimensions: RoomDimensions = body.room_dimensions
      ? {
          length: Math.min(2000, Math.max(100, Math.round(Number(body.room_dimensions.length) || 400))),
          width: Math.min(2000, Math.max(100, Math.round(Number(body.room_dimensions.width) || 300))),
          height: Math.min(600, Math.max(180, Math.round(Number(body.room_dimensions.height) || 280))),
        }
      : (existing.room_dimensions as RoomDimensions);

    const rawModules: DesignModule[] = Array.isArray(body.design_data)
      ? body.design_data
      : ((existing.design_data as DesignModule[]) ?? []);

    const sanitizedModules = rawModules.map((mod) =>
      constrainAndSnapModule(mod, nextDimensions, false),
    );

    const nextAccessories = sanitizeAccessoriesState(
      body.accessories ?? (existing.accessories as AccessoriesState),
    );

    const rab = calculateRabSummary(
      sanitizedModules,
      nextAccessories,
      (hplRows as HplItem[]) ?? [],
    );

    const updates: Record<string, unknown> = {
      room_dimensions: nextDimensions,
      design_data: sanitizedModules,
      accessories: nextAccessories,
      total_price: rab.grandTotal,
    };

    if (body.customer_name !== undefined) {
      updates.customer_name = String(body.customer_name).trim().slice(0, 100);
    }
    if (body.customer_phone !== undefined) {
      updates.customer_phone = normalizeWaNumber(String(body.customer_phone)).slice(0, 20);
    }
    if (body.address !== undefined) {
      updates.address = String(body.address).trim();
    }
    if (body.room_type && ROOM_TYPES.includes(body.room_type)) {
      updates.room_type = body.room_type;
    }
    if (body.status && PROJECT_STATUSES.includes(body.status)) {
      updates.status = body.status;
    }
    if (Array.isArray(body.survey_photos)) {
      updates.survey_photos = body.survey_photos.filter(
        (u): u is string => typeof u === 'string',
      );
    }

    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ item: data, rab });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan proyek.' },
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
      .from('projects')
      .select('survey_photos')
      .eq('id', id)
      .single();

    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (Array.isArray(existing?.survey_photos) && existing.survey_photos.length > 0) {
      const paths = existing.survey_photos
        .map((url: string) => extractBucketPath(url, 'survey-photos'))
        .filter((p: string | null): p is string => Boolean(p));
      if (paths.length > 0) {
        await supabase.storage.from('survey-photos').remove(paths);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghapus proyek.' },
      { status: 500 },
    );
  }
}
