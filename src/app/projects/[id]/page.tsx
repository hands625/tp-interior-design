import { notFound, redirect } from 'next/navigation';
import { AppNavbar } from '@/components/AppNavbar';
import { ProjectStudioClient } from '@/components/ProjectStudioClient';
import { isTeamAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type { HplItem, ProjectRecord } from '@/types/interior';

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await isTeamAuthenticated())) {
    redirect('/login');
  }

  const { id } = await params;
  const supabase = getSupabaseAdmin();

  const [{ data: project, error: projError }, { data: hplRows }] =
    await Promise.all([
      supabase.from('projects').select('*').eq('id', id).single(),
      supabase
        .from('hpl_catalog')
        .select('*')
        .order('created_at', { ascending: true }),
    ]);

  if (projError || !project) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="hidden md:block">
        <AppNavbar />
      </div>
      <main>
        <ProjectStudioClient
          initialProject={project as ProjectRecord}
          initialHpl={(hplRows as HplItem[]) ?? []}
        />
      </main>
    </div>
  );
}
