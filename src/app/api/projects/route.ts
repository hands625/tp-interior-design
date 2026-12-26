import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import {
  createDefaultAccessoriesState,
  normalizeWaNumber,
  PROJECT_STATUSES,
  ROOM_TYPES,
} from '@/lib/catalog-presets';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type { ProjectStatus, RoomDimensions, RoomType } from '@/types/interior';

function parseRoomDimensions(raw: Partial<RoomDimensions> | undefined): RoomDimensions {
  const length = Math.min(2000, Math.max(100, Math.round(Number(raw?.length) || 400)));
  const width = Math.min(2000, Math.max(100, Math.round(Number(raw?.width) || 300)));
  const height = Math.min(600, Math.max(180, Math.round(Number(raw?.height) || 280)));
  return { length, width, height };
}

export async function GET(req: NextRequest) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const searchParams = req.nextUrl.searchParams;
    const q = (searchParams.get('q') ?? '').trim();
    const status = (searchParams.get('status') ?? '').trim();
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 12));
    const offset = Math.max(0, Number(searchParams.get('offset')) || 0);

    const supabase = getSupabaseAdmin();

    // Pencarian, filter status, dan pagination murni di backend
    let query = supabase
      .from('projects')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (status && PROJECT_STATUSES.includes(status as ProjectStatus)) {
      query = query.eq('status', status);
    }

    if (q) {
      const safeQ = q.replace(/[%_,()]/g, ' ').trim();
      if (safeQ) {
        query = query.or(
          `customer_name.ilike.%${safeQ}%,address.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%`,
        );
      }
    }

    query = query.range(offset, offset + limit - 1);

    const [{ data, count, error }, { data: allStatuses }] = await Promise.all([
      query,
      supabase.from('projects').select('status, survey_photos'),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const metrics = {
      total: allStatuses?.length ?? 0,
      Draft: 0,
      Survei: 0,
      Penawaran: 0,
      Deal: 0,
      Batal: 0,
      batalWithPhotos: 0,
    };

    for (const row of allStatuses ?? []) {
      const st = row.status as ProjectStatus;
      if (st in metrics) {
        metrics[st] += 1;
      }
      if (
        st === 'Batal' &&
        Array.isArray(row.survey_photos) &&
        row.survey_photos.length > 0
      ) {
        metrics.batalWithPhotos += 1;
      }
    }

    return NextResponse.json({
      items: data ?? [],
      total: count ?? 0,
      limit,
      offset,
      metrics,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat daftar proyek.' },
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
      customer_name?: string;
      customer_phone?: string;
      address?: string;
      room_type?: RoomType;
      status?: ProjectStatus;
      room_dimensions?: Partial<RoomDimensions>;
      survey_photos?: string[];
    };

    const customerName = String(body.customer_name ?? '').trim().slice(0, 100);
    const customerPhone = normalizeWaNumber(String(body.customer_phone ?? '')).slice(0, 20);
    const address = String(body.address ?? '').trim();
    const roomType: RoomType = ROOM_TYPES.includes(body.room_type as RoomType)
      ? (body.room_type as RoomType)
      : 'Dapur';
    const status: ProjectStatus = PROJECT_STATUSES.includes(
      body.status as ProjectStatus,
    )
      ? (body.status as ProjectStatus)
      : 'Survei';
    const roomDimensions = parseRoomDimensions(body.room_dimensions);
    const surveyPhotos = Array.isArray(body.survey_photos)
      ? body.survey_photos.filter((u): u is string => typeof u === 'string')
      : [];

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: 'Nama pelanggan dan nomor WhatsApp wajib diisi.' },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('projects')
      .insert({
        customer_name: customerName,
        customer_phone: customerPhone,
        address,
        room_type: roomType,
        status,
        room_dimensions: roomDimensions,
        survey_photos: surveyPhotos,
        design_data: [],
        accessories: createDefaultAccessoriesState(),
        total_price: 0,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat proyek.' },
      { status: 500 },
    );
  }
}
