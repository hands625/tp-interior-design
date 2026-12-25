import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAdminClient: SupabaseClient | null = null;

function getCleanSupabaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return raw.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedAdminClient) return cachedAdminClient;

  const supabaseUrl = getCleanSupabaseUrl();
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap di .env.local (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY).',
    );
  }

  cachedAdminClient = createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedAdminClient;
}

/**
 * Mengekstrak path relatif di dalam bucket dari URL publik Supabase Storage.
 */
export function extractBucketPath(urlOrPath: string, bucketName: string): string | null {
  if (!urlOrPath) return null;
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = urlOrPath.indexOf(marker);
  if (idx !== -1) {
    return decodeURIComponent(urlOrPath.slice(idx + marker.length).split('?')[0]);
  }
  if (!urlOrPath.startsWith('http')) {
    return urlOrPath.replace(/^\/+/, '');
  }
  return null;
}
