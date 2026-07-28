-- Seed: Cal Poly SLO + academic terms spanning the quarter→semester transition.
-- Safe to re-run; all inserts use ON CONFLICT DO NOTHING.

insert into public.schools (name, email_domain, city, state)
values
  ('California Polytechnic State University, San Luis Obispo', 'calpoly.edu', 'San Luis Obispo', 'CA')
on conflict (email_domain) do nothing;

-- Academic terms. Plan §6.2: keep the quarter calendar (through Spring 2026)
-- AND the new semester calendar (starting Fall 2026) both resolvable.
with s as (select id from public.schools where email_domain = 'calpoly.edu')
insert into public.academic_terms (school_id, name, kind, start_date, end_date)
select s.id, v.name, v.kind, v.start_date::date, v.end_date::date
from s, (values
  -- Quarter system (legacy — Cal Poly SLO through 2025–2026 AY)
  ('Fall Quarter 2025',    'quarter',         '2025-09-18', '2025-12-12'),
  ('Winter Quarter 2026',  'quarter',         '2026-01-05', '2026-03-20'),
  ('Spring Quarter 2026',  'quarter',         '2026-03-30', '2026-06-12'),
  ('Summer 2026',          'summer-session',  '2026-06-15', '2026-09-04'),

  -- Semester system (new — Cal Poly SLO starting 2026–2027 AY).
  -- Dates are approximate; admins can adjust at /admin/terms.
  ('Fall Semester 2026',   'semester',        '2026-08-24', '2026-12-18'),
  ('Spring Semester 2027', 'semester',        '2027-01-11', '2027-05-14'),
  ('Summer 2027',          'summer-session',  '2027-05-24', '2027-08-06')
) as v(name, kind, start_date, end_date)
on conflict do nothing;
