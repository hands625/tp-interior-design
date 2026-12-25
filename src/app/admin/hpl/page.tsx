import { redirect } from 'next/navigation';
import { AdminHplClient } from '@/components/AdminHplClient';
import { AppNavbar } from '@/components/AppNavbar';
import { isTeamAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type { HplItem } from '@/types/interior';

export const dynamic = 'force-dynamic';

export default async function AdminHplPage() {
  if (!(await isTeamAuthenticated())) {
    redirect('/login');
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('hpl_catalog')
    .select('*')
    .order('created_at', { ascending: true });

  return (
    <div className="min-h-screen bg-slate-900">
      <AppNavbar />
      <main>
        <AdminHplClient initialItems={(data as HplItem[]) ?? []} />
      </main>
    </div>
  );
}
