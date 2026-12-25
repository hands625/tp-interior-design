import { redirect } from 'next/navigation';
import { AppNavbar } from '@/components/AppNavbar';
import { NewProjectClient } from '@/components/NewProjectClient';
import { isTeamAuthenticated } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function NewProjectPage() {
  if (!(await isTeamAuthenticated())) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <AppNavbar />
      <main>
        <NewProjectClient />
      </main>
    </div>
  );
}
