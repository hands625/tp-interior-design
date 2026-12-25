-- ============================================================================
-- TP Interior Design — Referensi Skema Database & Storage Supabase (Idempoten)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.hpl_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand varchar(50) NOT NULL DEFAULT 'Taco',
  code varchar(50) UNIQUE NOT NULL,
  name varchar(100) NOT NULL,
  category varchar(50) NOT NULL DEFAULT 'Woodgrain',
  texture_url text,
  price_per_meter numeric NOT NULL DEFAULT 2200000,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name varchar(100) NOT NULL,
  customer_phone varchar(20) NOT NULL,
  address text DEFAULT '',
  room_type varchar(50) NOT NULL DEFAULT 'Dapur',
  room_dimensions jsonb NOT NULL DEFAULT '{"length": 400, "width": 300, "height": 280}'::jsonb,
  survey_photos text[] NOT NULL DEFAULT '{}'::text[],
  design_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  accessories jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_price numeric NOT NULL DEFAULT 0,
  status varchar(20) NOT NULL DEFAULT 'Survei',
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('survey-photos', 'survey-photos', true),
  ('hpl-textures', 'hpl-textures', true)
ON CONFLICT (id) DO NOTHING;
