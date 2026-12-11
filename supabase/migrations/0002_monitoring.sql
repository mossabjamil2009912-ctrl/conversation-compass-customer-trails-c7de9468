-- monitored_systems
create table if not exists public.monitored_systems (id uuid default gen_random_uuid() not null, customer_phone text not null, customer_name text default ''::text not null, brand text not null, station_id text not null, serial text default ''::text not null, expected_daily_kwh numeric, tariff_per_kwh numeric default 0 not null, active boolean default true not null, last_seen_at timestamp with time zone, created_at timestamp with time zone default now() not null);
alter table public.monitored_systems enable row level security;
CREATE UNIQUE INDEX IF NOT EXISTS monitored_systems_pkey ON public.monitored_systems USING btree (id);
CREATE UNIQUE INDEX IF NOT EXISTS monitored_systems_brand_station_id_key ON public.monitored_systems USING btree (brand, station_id);
CREATE INDEX IF NOT EXISTS monitored_systems_phone_idx ON public.monitored_systems USING btree (customer_phone);
-- system_alerts
create table if not exists public.system_alerts (id uuid default gen_random_uuid() not null, system_id uuid not null, kind text not null, detail text default ''::text not null, opened_at timestamp with time zone default now() not null, resolved_at timestamp with time zone);
alter table public.system_alerts enable row level security;
CREATE UNIQUE INDEX IF NOT EXISTS system_alerts_pkey ON public.system_alerts USING btree (id);
CREATE UNIQUE INDEX IF NOT EXISTS system_alerts_open_idx ON public.system_alerts USING btree (system_id, kind) WHERE (resolved_at IS NULL);
-- system_daily
create table if not exists public.system_daily (system_id uuid not null, day date not null, pv_kwh numeric default 0 not null, expected_kwh numeric, empty_at timestamp with time zone);
alter table public.system_daily enable row level security;
CREATE UNIQUE INDEX IF NOT EXISTS system_daily_pkey ON public.system_daily USING btree (system_id, day);
-- system_readings
create table if not exists public.system_readings (id bigint default nextval('system_readings_id_seq'::regclass) not null, system_id uuid not null, ts timestamp with time zone not null, pv_kw numeric, load_kw numeric, grid_kw numeric, soc numeric, battery_v numeric, day_pv_kwh numeric, fault_codes _text default '{}'::text[] not null);
alter table public.system_readings enable row level security;
CREATE UNIQUE INDEX IF NOT EXISTS system_readings_pkey ON public.system_readings USING btree (id);
CREATE UNIQUE INDEX IF NOT EXISTS system_readings_system_id_ts_key ON public.system_readings USING btree (system_id, ts);
CREATE INDEX IF NOT EXISTS system_readings_sys_ts_idx ON public.system_readings USING btree (system_id, ts DESC);
