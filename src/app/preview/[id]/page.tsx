import { notFound } from 'next/navigation';
import { PreviewClient } from '@/components/PreviewClient';
import { calculateRabSummary, sanitizeAccessoriesState } from '@/lib/rab';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type {
  AccessoriesState,
  DesignModule,
  HplItem,
  ProjectStatus,
  RoomDimensions,
  RoomType,
} from '@/types/interior';

export const dynamic = 'force-dynamic';

export default async function ClientPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = getSupabaseAdmin();

  const [{ data: project, error }, { data: hplRows }] = await Promise.all([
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

  if (error || !project) {
    notFound();
  }

  const catalog = (hplRows as HplItem[]) ?? [];
  const designData = Array.isArray(project.design_data)
    ? (project.design_data as DesignModule[])
    : [];
  const accessories = sanitizeAccessoriesState(
    project.accessories as Partial<AccessoriesState>,
  );
  const rab = calculateRabSummary(designData, accessories, catalog);

  return (
    <PreviewClient
      project={{
        id: project.id,
        customer_name: project.customer_name,
        room_type: (project.room_type as RoomType) || 'Dapur',
        status: (project.status as ProjectStatus) || 'Penawaran',
        room_dimensions: (project.room_dimensions as RoomDimensions) ?? {
          length: 400,
          width: 300,
          height: 280,
        },
        design_data: designData,
        created_at: project.created_at,
      }}
      hplCatalog={catalog}
      rab={rab}
    />
  );
}
