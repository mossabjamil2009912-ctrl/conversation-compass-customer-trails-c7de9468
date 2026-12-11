CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq START WITH 1010 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.system_readings_id_seq;

CREATE TABLE public.acts_engineers (id uuid NOT NULL DEFAULT gen_random_uuid(), kind text NOT NULL DEFAULT 'engineer', status text NOT NULL DEFAULT 'pending', reject_reason text, name text NOT NULL, phone text NOT NULL, email text, photo_url text, specialty text NOT NULL, university text, grad_year integer, qualifications text, skills text[] NOT NULL DEFAULT '{}', tools text[] NOT NULL DEFAULT '{}', services text[] NOT NULL DEFAULT '{}', years_exp integer NOT NULL DEFAULT 0, projects jsonb NOT NULL DEFAULT '[]', governorate text, city text, bio text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), added_via text, extra_locations text[] NOT NULL DEFAULT '{}');
CREATE TABLE public.acts_options (kind text NOT NULL, value text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.acts_review_reports (id uuid NOT NULL DEFAULT gen_random_uuid(), review_id uuid NOT NULL, reason text NOT NULL, resolved boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.acts_reviews (id uuid NOT NULL DEFAULT gen_random_uuid(), request_id uuid NOT NULL, engineer_id uuid NOT NULL, rating integer NOT NULL, quality integer NOT NULL, punctuality integer NOT NULL, professionalism integer NOT NULL, responsiveness integer NOT NULL, comment text, reviewer_name text, hidden boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.acts_service_requests (id uuid NOT NULL DEFAULT gen_random_uuid(), engineer_id uuid, customer_id uuid, name text, phone text NOT NULL, service text NOT NULL, governorate text, city text, location text, description text NOT NULL DEFAULT '', attachments jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'new', admin_notes text, review_token text NOT NULL DEFAULT replace((gen_random_uuid())::text, '-', ''), completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.app_settings (key text NOT NULL, value numeric NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), text_value text);
CREATE TABLE public.bot_button_locks (context_id text NOT NULL, choice text, phone text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.bot_steps (id text NOT NULL DEFAULT substr(md5((random())::text), 1, 8), trigger_key text, trigger_id text, trigger_title text, section text, body text NOT NULL DEFAULT '', kind text NOT NULL DEFAULT 'buttons', list_button text, options jsonb NOT NULL DEFAULT '[]', active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.bot_texts (key text NOT NULL, msg_key text NOT NULL, kind text NOT NULL DEFAULT 'text', section text NOT NULL DEFAULT 'رسائل أخرى', place text, sort integer NOT NULL DEFAULT 0, original text NOT NULL, value text, btn_id text, btn_desc text, desc_value text, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.catalog_categories (id uuid NOT NULL DEFAULT gen_random_uuid(), name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.catalog_chunks (id uuid NOT NULL DEFAULT gen_random_uuid(), catalog_id uuid NOT NULL, page integer NOT NULL DEFAULT 1, content text NOT NULL, fts tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, COALESCE(content, ''))) STORED, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.catalog_items (key text NOT NULL, kind text NOT NULL DEFAULT 'item', category text NOT NULL DEFAULT 'other', category_title text, name text NOT NULL, unit text, price numeric, label text, pdf_url text, specs jsonb NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true, sort integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(), auto_rules jsonb NOT NULL DEFAULT '[]');
CREATE TABLE public.catalog_profiles (catalog_id uuid NOT NULL, summary_ar text NOT NULL DEFAULT '', summary_en text NOT NULL DEFAULT '', specs jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.catalogs (id uuid NOT NULL DEFAULT gen_random_uuid(), title text NOT NULL, description text NOT NULL DEFAULT '', keywords text NOT NULL DEFAULT '', category_id uuid, language text NOT NULL DEFAULT 'ar', file_path text NOT NULL, cover_path text, page_count integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.customer_push_tokens (id uuid NOT NULL DEFAULT gen_random_uuid(), phone text NOT NULL, token text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.customers (id uuid NOT NULL DEFAULT gen_random_uuid(), phone text NOT NULL, name text, city text, notes text, system text, last_message text, stage text NOT NULL DEFAULT 'new', unread integer NOT NULL DEFAULT 0, last_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), bot_paused boolean NOT NULL DEFAULT false, deleted_at timestamptz, blocked boolean NOT NULL DEFAULT false, hidden_before timestamptz, app_chat boolean NOT NULL DEFAULT false, support_mode boolean NOT NULL DEFAULT false);
CREATE TABLE public.messages (id uuid NOT NULL DEFAULT gen_random_uuid(), customer_id uuid NOT NULL, direction text NOT NULL DEFAULT 'customer', kind text NOT NULL DEFAULT 'text', text text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), file_name text, media_id text, media_url text, mime text);
CREATE TABLE public.notifications (id text NOT NULL, payload jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.orders (id uuid NOT NULL DEFAULT gen_random_uuid(), customer_id uuid, phone text NOT NULL, name text, city text, amount text, details text, invoice_no text, method text, status text NOT NULL DEFAULT 'pending', decided_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.orders_legacy (id text NOT NULL, payload jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.preset_reports (preset_title text NOT NULL, kind text NOT NULL, path text NOT NULL, file_name text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.quotes (id uuid NOT NULL DEFAULT gen_random_uuid(), quote_no text NOT NULL DEFAULT ('ACTES-Q-' || to_char(now(), 'YYMMDD-HH24MISS')), customer_id uuid, customer_name text, phone text, city text, items jsonb NOT NULL DEFAULT '[]', total numeric NOT NULL DEFAULT 0, notes text, created_at timestamptz NOT NULL DEFAULT now(), created_by_team_id uuid, created_via text);
CREATE TABLE public.report_requests (id uuid NOT NULL DEFAULT gen_random_uuid(), customer_id uuid, phone text NOT NULL, name text, system_label text, kind text NOT NULL DEFAULT 'pvsyst', status text NOT NULL DEFAULT 'pending', sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), file_path text, file_name text, city text, lat double precision, lon double precision, tilt double precision, azimuth text, loads jsonb);
CREATE TABLE public.study_sms (id uuid NOT NULL DEFAULT gen_random_uuid(), code text NOT NULL, phone text NOT NULL, customer text, status text NOT NULL DEFAULT 'pending', error text, created_at timestamptz NOT NULL DEFAULT now(), kind text NOT NULL DEFAULT 'system', send_after timestamptz);
CREATE TABLE public.support_devices (device_id text NOT NULL, phone text NOT NULL, name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.support_tickets (id uuid NOT NULL DEFAULT gen_random_uuid(), ticket_no text NOT NULL DEFAULT ('ACTES-SUP-' || (nextval('public.support_ticket_seq'::regclass))::text), customer_id uuid, phone text NOT NULL, name text, city text, device text, issue_type text, description text, media_id text, media_type text, status text NOT NULL DEFAULT 'open', assigned_to text, resolved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.user_team (id uuid NOT NULL DEFAULT gen_random_uuid(), name text NOT NULL, phone text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.monitored_systems (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_phone text NOT NULL, customer_name text NOT NULL DEFAULT '', brand text NOT NULL, station_id text NOT NULL, serial text NOT NULL DEFAULT '', expected_daily_kwh numeric, tariff_per_kwh numeric NOT NULL DEFAULT 0, active boolean NOT NULL DEFAULT true, last_seen_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (brand, station_id));
CREATE TABLE public.system_alerts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), system_id uuid NOT NULL, kind text NOT NULL, detail text NOT NULL DEFAULT '', opened_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
CREATE TABLE public.system_daily (system_id uuid NOT NULL, day date NOT NULL, pv_kwh numeric NOT NULL DEFAULT 0, expected_kwh numeric, empty_at timestamptz, PRIMARY KEY (system_id, day));
CREATE TABLE public.system_readings (id bigint PRIMARY KEY DEFAULT nextval('public.system_readings_id_seq'::regclass), system_id uuid NOT NULL, ts timestamptz NOT NULL, pv_kw numeric, load_kw numeric, grid_kw numeric, soc numeric, battery_v numeric, day_pv_kwh numeric, fault_codes text[] NOT NULL DEFAULT '{}', UNIQUE (system_id, ts));
ALTER SEQUENCE public.system_readings_id_seq OWNED BY public.system_readings.id;

ALTER TABLE public.acts_engineers ADD PRIMARY KEY (id);
ALTER TABLE public.acts_options ADD PRIMARY KEY (kind, value);
ALTER TABLE public.acts_review_reports ADD PRIMARY KEY (id);
ALTER TABLE public.acts_reviews ADD PRIMARY KEY (id);
ALTER TABLE public.acts_reviews ADD CONSTRAINT acts_reviews_request_id_key UNIQUE (request_id);
ALTER TABLE public.acts_service_requests ADD PRIMARY KEY (id);
ALTER TABLE public.app_settings ADD PRIMARY KEY (key);
ALTER TABLE public.bot_button_locks ADD PRIMARY KEY (context_id);
ALTER TABLE public.bot_steps ADD PRIMARY KEY (id);
ALTER TABLE public.bot_texts ADD PRIMARY KEY (key);
ALTER TABLE public.catalog_categories ADD PRIMARY KEY (id);
ALTER TABLE public.catalog_chunks ADD PRIMARY KEY (id);
ALTER TABLE public.catalog_items ADD PRIMARY KEY (key);
ALTER TABLE public.catalog_profiles ADD PRIMARY KEY (catalog_id);
ALTER TABLE public.catalogs ADD PRIMARY KEY (id);
ALTER TABLE public.customer_push_tokens ADD PRIMARY KEY (id);
ALTER TABLE public.customer_push_tokens ADD CONSTRAINT customer_push_tokens_token_key UNIQUE (token);
ALTER TABLE public.customers ADD PRIMARY KEY (id);
ALTER TABLE public.messages ADD PRIMARY KEY (id);
ALTER TABLE public.notifications ADD PRIMARY KEY (id);
ALTER TABLE public.orders ADD PRIMARY KEY (id);
ALTER TABLE public.orders_legacy ADD PRIMARY KEY (id);
ALTER TABLE public.preset_reports ADD PRIMARY KEY (preset_title, kind);
ALTER TABLE public.quotes ADD PRIMARY KEY (id);
ALTER TABLE public.report_requests ADD PRIMARY KEY (id);
ALTER TABLE public.study_sms ADD PRIMARY KEY (id);
ALTER TABLE public.study_sms ADD CONSTRAINT study_sms_code_key UNIQUE (code);
ALTER TABLE public.support_devices ADD PRIMARY KEY (device_id);
ALTER TABLE public.support_tickets ADD PRIMARY KEY (id);
ALTER TABLE public.user_team ADD PRIMARY KEY (id);
ALTER TABLE public.user_team ADD CONSTRAINT user_team_phone_key UNIQUE (phone);

ALTER TABLE public.acts_review_reports ADD FOREIGN KEY (review_id) REFERENCES public.acts_reviews(id) ON DELETE CASCADE;
ALTER TABLE public.acts_reviews ADD FOREIGN KEY (engineer_id) REFERENCES public.acts_engineers(id) ON DELETE CASCADE;
ALTER TABLE public.acts_reviews ADD FOREIGN KEY (request_id) REFERENCES public.acts_service_requests(id) ON DELETE CASCADE;
ALTER TABLE public.acts_service_requests ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;
ALTER TABLE public.acts_service_requests ADD FOREIGN KEY (engineer_id) REFERENCES public.acts_engineers(id) ON DELETE SET NULL;
ALTER TABLE public.catalog_chunks ADD FOREIGN KEY (catalog_id) REFERENCES public.catalogs(id) ON DELETE CASCADE;
ALTER TABLE public.catalog_profiles ADD FOREIGN KEY (catalog_id) REFERENCES public.catalogs(id) ON DELETE CASCADE;
ALTER TABLE public.catalogs ADD FOREIGN KEY (category_id) REFERENCES public.catalog_categories(id) ON DELETE SET NULL;
ALTER TABLE public.messages ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;
ALTER TABLE public.orders ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;
ALTER TABLE public.quotes ADD FOREIGN KEY (created_by_team_id) REFERENCES public.user_team(id) ON DELETE SET NULL;
ALTER TABLE public.quotes ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;
ALTER TABLE public.report_requests ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;
ALTER TABLE public.support_tickets ADD FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX acts_review_reports_review_id_idx ON public.acts_review_reports (review_id);
CREATE INDEX acts_reviews_engineer_id_idx ON public.acts_reviews (engineer_id);
CREATE INDEX acts_service_requests_customer_id_idx ON public.acts_service_requests (customer_id);
CREATE INDEX acts_service_requests_engineer_id_idx ON public.acts_service_requests (engineer_id);
CREATE UNIQUE INDEX acts_service_requests_review_token_idx ON public.acts_service_requests (review_token);
CREATE INDEX catalog_chunks_catalog_id_idx ON public.catalog_chunks (catalog_id);
CREATE INDEX catalog_chunks_fts_idx ON public.catalog_chunks USING gin (fts);
CREATE INDEX catalogs_category_id_idx ON public.catalogs (category_id);
CREATE INDEX customer_push_tokens_phone_idx ON public.customer_push_tokens (phone);
CREATE INDEX customers_phone_idx ON public.customers (phone);
CREATE INDEX messages_customer_created_idx ON public.messages (customer_id, created_at);
CREATE INDEX orders_customer_id_idx ON public.orders (customer_id);
CREATE INDEX quotes_created_by_team_idx ON public.quotes (created_by_team_id);
CREATE INDEX quotes_customer_id_idx ON public.quotes (customer_id);
CREATE INDEX report_requests_customer_id_idx ON public.report_requests (customer_id);
CREATE INDEX study_sms_due_idx ON public.study_sms (send_after) WHERE status = 'pending' AND send_after IS NOT NULL;
CREATE INDEX study_sms_phone_created_idx ON public.study_sms (phone, created_at DESC);
CREATE INDEX support_tickets_customer_id_idx ON public.support_tickets (customer_id);
CREATE INDEX monitored_systems_phone_idx ON public.monitored_systems (customer_phone);
CREATE UNIQUE INDEX system_alerts_open_idx ON public.system_alerts (system_id, kind) WHERE resolved_at IS NULL;
CREATE INDEX system_readings_sys_ts_idx ON public.system_readings (system_id, ts DESC);

DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
  END LOOP;
END $$;
GRANT ALL ON SEQUENCE public.support_ticket_seq, public.system_readings_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.acts_review_after_done() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $f$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.acts_service_requests WHERE id = NEW.request_id AND status = 'done') THEN
    RAISE EXCEPTION 'Review allowed only after the request is done';
  END IF;
  RETURN NEW;
END $f$;

CREATE OR REPLACE FUNCTION public.search_catalog_chunks(q text, lim integer DEFAULT 8)
 RETURNS TABLE(catalog_id uuid, title text, page integer, content text, score real)
 LANGUAGE sql STABLE SET search_path TO 'public' AS $f$
  SELECT c.catalog_id, k.title, c.page, c.content, ts_rank(c.fts, websearch_to_tsquery('simple', q)) AS score
  FROM public.catalog_chunks c JOIN public.catalogs k ON k.id = c.catalog_id
  WHERE c.fts @@ websearch_to_tsquery('simple', q) OR c.content ILIKE '%' || q || '%'
  ORDER BY score DESC LIMIT greatest(1, least(coalesce(lim, 8), 50));
$f$;

CREATE TRIGGER acts_reviews_require_done BEFORE INSERT ON public.acts_reviews FOR EACH ROW EXECUTE FUNCTION public.acts_review_after_done();