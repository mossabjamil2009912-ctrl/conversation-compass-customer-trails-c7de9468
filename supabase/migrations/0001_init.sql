-- ACTES: مخطط قاعدة البيانات (لقطة من قاعدة البيانات الحيّة)
-- المستودع لا يحمل الترحيلات الأصلية، وهذا الملف يبني نفس الجداول والفهارس والقيود.
-- ترتيب الاستعادة: طبّق هذا الملف، ثم `bun scripts/import-data.mjs`، ثم `bun scripts/import-storage.mjs`.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq START WITH 1010 INCREMENT BY 1;

-- ============ الجداول ============
CREATE TABLE IF NOT EXISTS public.acts_engineers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'engineer'::text,
  status text NOT NULL DEFAULT 'pending'::text,
  reject_reason text,
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  photo_url text,
  specialty text NOT NULL,
  university text,
  grad_year integer,
  qualifications text,
  skills text[] NOT NULL DEFAULT '{}'::text[],
  tools text[] NOT NULL DEFAULT '{}'::text[],
  services text[] NOT NULL DEFAULT '{}'::text[],
  years_exp integer NOT NULL DEFAULT 0,
  projects jsonb NOT NULL DEFAULT '[]'::jsonb,
  governorate text,
  city text,
  bio text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  added_via text,
  extra_locations text[] NOT NULL DEFAULT '{}'::text[]
);

CREATE TABLE IF NOT EXISTS public.acts_options (
  kind text NOT NULL,
  value text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.acts_review_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL,
  reason text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.acts_reviews (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  engineer_id uuid NOT NULL,
  rating integer NOT NULL,
  quality integer NOT NULL,
  punctuality integer NOT NULL,
  professionalism integer NOT NULL,
  responsiveness integer NOT NULL,
  comment text,
  reviewer_name text,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.acts_service_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  engineer_id uuid,
  customer_id uuid,
  name text,
  phone text NOT NULL,
  service text NOT NULL,
  governorate text,
  city text,
  location text,
  description text NOT NULL DEFAULT ''::text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'new'::text,
  admin_notes text,
  review_token text NOT NULL DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text),
  completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text NOT NULL,
  value numeric NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  text_value text
);

CREATE TABLE IF NOT EXISTS public.bot_button_locks (
  context_id text NOT NULL,
  choice text,
  phone text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bot_steps (
  id text NOT NULL DEFAULT substr(md5((random())::text), 1, 8),
  trigger_key text,
  trigger_id text,
  trigger_title text,
  section text,
  body text NOT NULL DEFAULT ''::text,
  kind text NOT NULL DEFAULT 'buttons'::text,
  list_button text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bot_texts (
  key text NOT NULL,
  msg_key text NOT NULL,
  kind text NOT NULL DEFAULT 'text'::text,
  section text NOT NULL DEFAULT 'رسائل أخرى'::text,
  place text,
  sort integer NOT NULL DEFAULT 0,
  original text NOT NULL,
  value text,
  btn_id text,
  btn_desc text,
  desc_value text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalog_categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalog_chunks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  catalog_id uuid NOT NULL,
  page integer NOT NULL DEFAULT 1,
  content text NOT NULL,
  fts tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, COALESCE(content, ''::text))) STORED,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalog_items (
  key text NOT NULL,
  kind text NOT NULL DEFAULT 'item'::text,
  category text NOT NULL DEFAULT 'other'::text,
  category_title text,
  name text NOT NULL,
  unit text,
  price numeric,
  label text,
  pdf_url text,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  auto_rules jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS public.catalog_profiles (
  catalog_id uuid NOT NULL,
  summary_ar text NOT NULL DEFAULT ''::text,
  summary_en text NOT NULL DEFAULT ''::text,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalogs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT ''::text,
  keywords text NOT NULL DEFAULT ''::text,
  category_id uuid,
  language text NOT NULL DEFAULT 'ar'::text,
  file_path text NOT NULL,
  cover_path text,
  page_count integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_push_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  token text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  name text,
  city text,
  notes text,
  system text,
  last_message text,
  stage text NOT NULL DEFAULT 'new'::text,
  unread integer NOT NULL DEFAULT 0,
  last_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  bot_paused boolean NOT NULL DEFAULT false,
  deleted_at timestamp with time zone,
  blocked boolean NOT NULL DEFAULT false,
  hidden_before timestamp with time zone,
  app_chat boolean NOT NULL DEFAULT false,
  support_mode boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  direction text NOT NULL DEFAULT 'customer'::text,
  kind text NOT NULL DEFAULT 'text'::text,
  text text NOT NULL DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  file_name text,
  media_id text,
  media_url text,
  mime text
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_id uuid,
  phone text NOT NULL,
  name text,
  city text,
  amount text,
  details text,
  invoice_no text,
  method text,
  status text NOT NULL DEFAULT 'pending'::text,
  decided_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders_legacy (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.preset_reports (
  preset_title text NOT NULL,
  kind text NOT NULL,
  path text NOT NULL,
  file_name text NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  quote_no text NOT NULL DEFAULT ('ACTES-Q-'::text || to_char(now(), 'YYMMDD-HH24MISS'::text)),
  customer_id uuid,
  customer_name text,
  phone text,
  city text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by_team_id uuid,
  created_via text
);

CREATE TABLE IF NOT EXISTS public.report_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_id uuid,
  phone text NOT NULL,
  name text,
  system_label text,
  kind text NOT NULL DEFAULT 'pvsyst'::text,
  status text NOT NULL DEFAULT 'pending'::text,
  sent_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  file_path text,
  file_name text,
  city text,
  lat double precision,
  lon double precision,
  tilt double precision,
  azimuth text,
  loads jsonb
);

CREATE TABLE IF NOT EXISTS public.study_sms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL,
  phone text NOT NULL,
  customer text,
  status text NOT NULL DEFAULT 'pending'::text,
  error text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  kind text NOT NULL DEFAULT 'system'::text,
  send_after timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.support_devices (
  device_id text NOT NULL,
  phone text NOT NULL,
  name text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ticket_no text NOT NULL DEFAULT ('ACTES-SUP-'::text || (nextval('support_ticket_seq'::regclass))::text),
  customer_id uuid,
  phone text NOT NULL,
  name text,
  city text,
  device text,
  issue_type text,
  description text,
  media_id text,
  media_type text,
  status text NOT NULL DEFAULT 'open'::text,
  assigned_to text,
  resolved_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_team (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- ============ القيود ============
ALTER TABLE ONLY public.acts_engineers ADD CONSTRAINT acts_engineers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.acts_options ADD CONSTRAINT acts_options_pkey PRIMARY KEY (kind, value);
ALTER TABLE ONLY public.acts_review_reports ADD CONSTRAINT acts_review_reports_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.acts_review_reports ADD CONSTRAINT acts_review_reports_review_id_fkey FOREIGN KEY (review_id) REFERENCES acts_reviews(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.acts_reviews ADD CONSTRAINT acts_reviews_engineer_id_fkey FOREIGN KEY (engineer_id) REFERENCES acts_engineers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.acts_reviews ADD CONSTRAINT acts_reviews_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.acts_reviews ADD CONSTRAINT acts_reviews_request_id_fkey FOREIGN KEY (request_id) REFERENCES acts_service_requests(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.acts_reviews ADD CONSTRAINT acts_reviews_request_id_key UNIQUE (request_id);
ALTER TABLE ONLY public.acts_service_requests ADD CONSTRAINT acts_service_requests_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.acts_service_requests ADD CONSTRAINT acts_service_requests_engineer_id_fkey FOREIGN KEY (engineer_id) REFERENCES acts_engineers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.acts_service_requests ADD CONSTRAINT acts_service_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.app_settings ADD CONSTRAINT app_settings_pkey PRIMARY KEY (key);
ALTER TABLE ONLY public.bot_button_locks ADD CONSTRAINT bot_button_locks_pkey PRIMARY KEY (context_id);
ALTER TABLE ONLY public.bot_steps ADD CONSTRAINT bot_steps_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.bot_texts ADD CONSTRAINT bot_texts_pkey PRIMARY KEY (key);
ALTER TABLE ONLY public.catalog_categories ADD CONSTRAINT catalog_categories_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.catalog_chunks ADD CONSTRAINT catalog_chunks_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES catalogs(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.catalog_chunks ADD CONSTRAINT catalog_chunks_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.catalog_items ADD CONSTRAINT catalog_items_pkey PRIMARY KEY (key);
ALTER TABLE ONLY public.catalog_profiles ADD CONSTRAINT catalog_profiles_catalog_id_fkey FOREIGN KEY (catalog_id) REFERENCES catalogs(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.catalog_profiles ADD CONSTRAINT catalog_profiles_pkey PRIMARY KEY (catalog_id);
ALTER TABLE ONLY public.catalogs ADD CONSTRAINT catalogs_category_id_fkey FOREIGN KEY (category_id) REFERENCES catalog_categories(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.catalogs ADD CONSTRAINT catalogs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.customer_push_tokens ADD CONSTRAINT customer_push_tokens_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.customer_push_tokens ADD CONSTRAINT customer_push_tokens_token_key UNIQUE (token);
ALTER TABLE ONLY public.customers ADD CONSTRAINT customers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.messages ADD CONSTRAINT messages_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.orders ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.orders ADD CONSTRAINT orders_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.orders_legacy ADD CONSTRAINT orders_legacy_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.preset_reports ADD CONSTRAINT preset_reports_pkey PRIMARY KEY (preset_title, kind);
ALTER TABLE ONLY public.quotes ADD CONSTRAINT quotes_created_by_team_id_fkey FOREIGN KEY (created_by_team_id) REFERENCES user_team(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.quotes ADD CONSTRAINT quotes_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.quotes ADD CONSTRAINT quotes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.report_requests ADD CONSTRAINT report_requests_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.report_requests ADD CONSTRAINT report_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.study_sms ADD CONSTRAINT study_sms_code_key UNIQUE (code);
ALTER TABLE ONLY public.study_sms ADD CONSTRAINT study_sms_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.support_devices ADD CONSTRAINT support_devices_pkey PRIMARY KEY (device_id);
ALTER TABLE ONLY public.support_tickets ADD CONSTRAINT support_tickets_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.support_tickets ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_team ADD CONSTRAINT user_team_phone_key UNIQUE (phone);
ALTER TABLE ONLY public.user_team ADD CONSTRAINT user_team_pkey PRIMARY KEY (id);

-- ============ الفهارس ============
CREATE INDEX acts_review_reports_review_id_idx ON public.acts_review_reports USING btree (review_id);
CREATE INDEX acts_reviews_engineer_id_idx ON public.acts_reviews USING btree (engineer_id);
CREATE UNIQUE INDEX acts_reviews_request_id_key ON public.acts_reviews USING btree (request_id);
CREATE INDEX acts_service_requests_customer_id_idx ON public.acts_service_requests USING btree (customer_id);
CREATE INDEX acts_service_requests_engineer_id_idx ON public.acts_service_requests USING btree (engineer_id);
CREATE UNIQUE INDEX acts_service_requests_review_token_idx ON public.acts_service_requests USING btree (review_token);
CREATE INDEX catalog_chunks_catalog_id_idx ON public.catalog_chunks USING btree (catalog_id);
CREATE INDEX catalog_chunks_fts_idx ON public.catalog_chunks USING gin (fts);
CREATE INDEX catalogs_category_id_idx ON public.catalogs USING btree (category_id);
CREATE INDEX customer_push_tokens_phone_idx ON public.customer_push_tokens USING btree (phone);
CREATE UNIQUE INDEX customer_push_tokens_token_key ON public.customer_push_tokens USING btree (token);
CREATE INDEX customers_phone_idx ON public.customers USING btree (phone);
CREATE INDEX messages_customer_created_idx ON public.messages USING btree (customer_id, created_at);
CREATE INDEX orders_customer_id_idx ON public.orders USING btree (customer_id);
CREATE INDEX quotes_created_by_team_idx ON public.quotes USING btree (created_by_team_id);
CREATE INDEX quotes_customer_id_idx ON public.quotes USING btree (customer_id);
CREATE INDEX report_requests_customer_id_idx ON public.report_requests USING btree (customer_id);
CREATE UNIQUE INDEX study_sms_code_key ON public.study_sms USING btree (code);
CREATE INDEX study_sms_due_idx ON public.study_sms USING btree (send_after) WHERE ((status = 'pending'::text) AND (send_after IS NOT NULL));
CREATE INDEX study_sms_phone_created_idx ON public.study_sms USING btree (phone, created_at DESC);
CREATE INDEX support_tickets_customer_id_idx ON public.support_tickets USING btree (customer_id);
CREATE UNIQUE INDEX user_team_phone_key ON public.user_team USING btree (phone);

-- ============ حماية الصفوف (RLS) ============
-- قاعدة البيانات الحيّة تفعيل فيها RLS على كل الجداول بدون أي سياسة؛
-- التطبيق يقرأ ويكتب بمفتاح service_role الذي يتجاوز RLS.
ALTER TABLE public.acts_engineers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acts_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acts_review_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acts_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acts_service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_button_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_texts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders_legacy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preset_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_team ENABLE ROW LEVEL SECURITY;

-- ============ الصلاحيات ============
GRANT ALL ON TABLE public.acts_engineers TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.acts_options TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.acts_review_reports TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.acts_reviews TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.acts_service_requests TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.app_settings TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.bot_button_locks TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.bot_steps TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.bot_texts TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.catalog_categories TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.catalog_chunks TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.catalog_items TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.catalog_profiles TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.catalogs TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.customer_push_tokens TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.customers TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.messages TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.notifications TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.orders TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.orders_legacy TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.preset_reports TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.quotes TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.report_requests TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.study_sms TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.support_devices TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.support_tickets TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.user_team TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE public.support_ticket_seq TO anon, authenticated, service_role;

-- ============ الدوال ============
CREATE OR REPLACE FUNCTION public.acts_review_after_done()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.acts_service_requests WHERE id = NEW.request_id AND status = 'done') THEN
    RAISE EXCEPTION 'Review allowed only after the request is done';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.search_catalog_chunks(q text, lim integer DEFAULT 8)
 RETURNS TABLE(catalog_id uuid, title text, page integer, content text, score real)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT c.catalog_id, k.title, c.page, c.content, ts_rank(c.fts, websearch_to_tsquery('simple', q)) AS score
  FROM public.catalog_chunks c JOIN public.catalogs k ON k.id = c.catalog_id
  WHERE c.fts @@ websearch_to_tsquery('simple', q) OR c.content ILIKE '%' || q || '%'
  ORDER BY score DESC LIMIT greatest(1, least(coalesce(lim, 8), 50));
$function$;

-- ============ المحفّزات ============
CREATE TRIGGER acts_reviews_require_done BEFORE INSERT ON public.acts_reviews FOR EACH ROW EXECUTE FUNCTION acts_review_after_done();

-- ============ دلاء التخزين ============
-- ثلاثة دلاء خاصة تُنشأ من واجهة Lovable Cloud أو بـ storage_create_bucket:
--   catalogs, crm-attachments, study-files

