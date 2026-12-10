create table if not exists public.customer_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  mobile text not null check (char_length(mobile) between 7 and 25),
  project_title text not null check (char_length(project_title) between 1 and 200),
  services text[] not null default '{}'
    check (services <@ array[
      'Website',
      'Project Report',
      'PPT',
      'Hardware Components Project',
      'Hardware Integrated with Website'
    ]::text[]),
  deadline text not null
    check (deadline in ('Within 3 days (Urgent)', 'Within 1 week', 'Within 2 weeks', 'Flexible / Exploring')),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

alter table public.customer_inquiries
  add column if not exists mobile text;

alter table public.customer_inquiries
  drop constraint if exists customer_inquiries_services_check;

alter table public.customer_inquiries
  add constraint customer_inquiries_services_check
  check (services <@ array[
    'Website',
    'Project Report',
    'PPT',
    'Hardware Components Project',
    'Hardware Integrated with Website'
  ]::text[]);

create index if not exists customer_inquiries_created_at_idx
  on public.customer_inquiries (created_at desc);

alter table public.customer_inquiries enable row level security;

revoke all on table public.customer_inquiries from anon, authenticated;
grant insert on table public.customer_inquiries to service_role;
