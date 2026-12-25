import { NextRequest, NextResponse } from 'next/server';
import { calculateRabSummary } from '@/lib/rab';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type {
  AccessoriesState,
  DesignModule,
  HplItem,
  ProjectRecord,
} from '@/types/interior';

/**
 * Endpoint publik read-only untuk halaman /preview/[id] pelanggan.
 * Sengaja tidak mengekspos customer_phone maupun address.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const [{ data: project, error: projError }, { data: hplItems, error: hplError }] =
      await Promise.all([
        supabase
          .from('projects')
          .select(
            'id, customer_name, room_type, status, room_dimensions, design_data, accessories, total_price, created_at',
          )
          .eq('id', id)
          .single(),
        supabase
          .from('hpl_catalog')
          .select('*')
          .order('created_at', { ascending: true }),
      ]);

    if (projError || !project) {
      return NextResponse.json(
        { error: 'Tautan desain tidak ditemukan atau sudah tidak tersedia.' },
        { status: 404 },
      );
    }

    if (hplError) {
      return NextResponse.json({ error: hplError.message }, { status: 500 });
    }

    const catalog = (hplItems as HplItem[]) ?? [];
    const rab = calculateRabSummary(
      (project.design_data as DesignModule[]) ?? [],
      (project.accessories as AccessoriesState) ?? undefined,
      catalog,
    );

    return NextResponse.json({
      project: project as Partial<ProjectRecord>,
      hplCatalog: catalog,
      rab,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat preview 3D.' },
      { status: 500 },
    );
  }
}
