import { NextRequest, NextResponse } from 'next/server';
import { isTeamAuthenticated } from '@/lib/auth';
import { extractBucketPath, getSupabaseAdmin } from '@/lib/supabase-server';

/**
 * Menghapus file foto survei di bucket `survey-photos` untuk proyek berstatus `Batal`
 * atau proyek lama (> N hari) TANPA menghapus baris proyek maupun data teks RAB.
 */
export async function POST(req: NextRequest) {
  if (!(await isTeamAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      mode?: 'batal' | 'batal_and_old';
      olderThanDays?: number;
    };

    const mode = body.mode === 'batal_and_old' ? 'batal_and_old' : 'batal';
    const olderThanDays = Math.max(7, Number(body.olderThanDays) || 60);
    const cutoffIso = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000,
    ).toISOString();

    const supabase = getSupabaseAdmin();
    const { data: candidates, error } = await supabase
      .from('projects')
      .select('id, status, created_at, survey_photos');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const targetProjects = (candidates ?? []).filter((proj) => {
      const photos = Array.isArray(proj.survey_photos) ? proj.survey_photos : [];
      if (photos.length === 0) return false;
      if (proj.status === 'Batal') return true;
      if (mode === 'batal_and_old' && proj.created_at < cutoffIso) return true;
      return false;
    });

    if (targetProjects.length === 0) {
      return NextResponse.json({
        cleanedProjects: 0,
        deletedFiles: 0,
        message: 'Tidak ada foto proyek batal atau proyek lama yang perlu dibersihkan.',
      });
    }

    const allPaths: string[] = [];
    for (const proj of targetProjects) {
      for (const url of proj.survey_photos as string[]) {
        const path = extractBucketPath(url, 'survey-photos');
        if (path) allPaths.push(path);
      }
    }

    if (allPaths.length > 0) {
      const { error: removeError } = await supabase.storage
        .from('survey-photos')
        .remove(allPaths);
      if (removeError) {
        return NextResponse.json(
          { error: `Gagal menghapus file di Storage: ${removeError.message}` },
          { status: 500 },
        );
      }
    }

    const ids = targetProjects.map((p) => p.id);
    const { error: updateError } = await supabase
      .from('projects')
      .update({ survey_photos: [] })
      .in('id', ids);

    if (updateError) {
      return NextResponse.json(
        { error: `File terhapus, namun gagal update database: ${updateError.message}` },
        { status: 500 },
      );
    }

    return NextResponse.json({
      cleanedProjects: targetProjects.length,
      deletedFiles: allPaths.length,
      message: `${allPaths.length} foto dari ${targetProjects.length} proyek berhasil dibersihkan. Data teks & RAB tetap aman.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membersihkan foto.' },
      { status: 500 },
    );
  }
}
