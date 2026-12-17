-- =====================================================================
-- LAGOV Portal: schemat bazy danych dla Supabase
-- Wklej całość w Supabase: SQL Editor > New query > Run.
-- Skrypt można uruchomić ponownie bez szkody (jest idempotentny).
-- =====================================================================

-- 1. Tabela zgłoszeń ---------------------------------------------------
create table if not exists public.applications (
  id             uuid primary key default gen_random_uuid(),
  ref_number     text not null unique,
  type           text not null check (type in ('business', 'id', 'license', 'complaint')),
  applicant_name text not null,
  contact        text,
  data           jsonb not null default '{}'::jsonb,
  status         text not null default 'pending'
                 check (status in ('pending', 'in_review', 'approved', 'rejected')),
  staff_note     text,
  reviewed_by    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists applications_created_idx on public.applications (created_at desc);
create index if not exists applications_status_idx on public.applications (status);

create sequence if not exists public.application_seq start 1;

-- 2. Tabela urzędników -------------------------------------------------
create table if not exists public.staff (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text
);

-- 3. Automatyczna aktualizacja daty zmiany -----------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists applications_touch on public.applications;
create trigger applications_touch
  before update on public.applications
  for each row execute function public.touch_updated_at();

-- 4. Sprawdzanie, czy zalogowany użytkownik jest urzędnikiem -----------
create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- 5. Zabezpieczenia (Row Level Security) -------------------------------
alter table public.applications enable row level security;
alter table public.staff enable row level security;

revoke all on public.applications from anon;
revoke all on public.staff from anon;
grant select, update on public.applications to authenticated;
grant select on public.staff to authenticated;

drop policy if exists "staff can read applications" on public.applications;
create policy "staff can read applications"
  on public.applications for select
  to authenticated
  using (public.is_staff());

drop policy if exists "staff can update applications" on public.applications;
create policy "staff can update applications"
  on public.applications for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "staff can read own row" on public.staff;
create policy "staff can read own row"
  on public.staff for select
  to authenticated
  using (user_id = auth.uid());

-- 6. Składanie wniosku (dostępne dla każdego, bez logowania) ------------
create or replace function public.submit_application(
  p_type    text,
  p_name    text,
  p_contact text,
  p_data    jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text;
begin
  if p_type not in ('business', 'id', 'license', 'complaint') then
    raise exception 'Invalid type';
  end if;
  if p_name is null or length(trim(p_name)) < 2 or length(p_name) > 120 then
    raise exception 'Invalid name';
  end if;
  if p_contact is not null and length(p_contact) > 120 then
    raise exception 'Invalid contact';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 8000 then
    raise exception 'Invalid data';
  end if;

  v_ref := 'LAGOV-' || to_char(now(), 'YYYY') || '-'
        || lpad(nextval('public.application_seq')::text, 4, '0') || '-'
        || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));

  insert into public.applications (ref_number, type, applicant_name, contact, data)
  values (v_ref, p_type, trim(p_name), nullif(trim(coalesce(p_contact, '')), ''), p_data);

  return v_ref;
end;
$$;

-- 7. Sprawdzanie statusu po numerze (publiczne, tylko podstawowe pola) --
create or replace function public.check_status(p_ref text)
returns table (
  ref_number text,
  type       text,
  status     text,
  staff_note text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select a.ref_number, a.type, a.status, a.staff_note, a.created_at, a.updated_at
  from public.applications a
  where a.ref_number = upper(trim(p_ref))
  limit 1;
$$;

revoke all on function public.submit_application(text, text, text, jsonb) from public;
revoke all on function public.check_status(text) from public;
revoke all on function public.is_staff() from public;

grant execute on function public.submit_application(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.check_status(text) to anon, authenticated;
grant execute on function public.is_staff() to authenticated;

-- 8. Dodawanie urzędnika (uruchom osobno, po założeniu konta w Authentication)
-- Zamień e-mail i nazwę na swoje, odkomentuj i kliknij Run:
--
-- insert into public.staff (user_id, display_name)
-- select id, 'Bob Black' from auth.users where email = 'twoj@email.pl'
-- on conflict (user_id) do update set display_name = excluded.display_name;
