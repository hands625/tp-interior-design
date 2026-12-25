import { redirect } from 'next/navigation';
import { AppNavbar } from '@/components/AppNavbar';
import { DashboardClient } from '@/components/DashboardClient';
import { isTeamAuthenticated } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!(await isTeamAuthenticated())) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <AppNavbar />
      <main>
        <DashboardClient />
      </main>
    </div>
  );
}
