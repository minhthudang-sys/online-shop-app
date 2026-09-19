-- Task 1 real schema migration: bring public.products in line with
-- collections/Products.ts (slugField, priceInCents, origin, tastingNotes,
-- process, roastLevel). Existing rows were 2 disposable same-day test rows.
-- Run manually in the Supabase Studio SQL Editor (Payload's own dev-mode
-- Drizzle push could not be scripted safely -- it's an interactive,
-- multi-step rename-detection wizard, not a single confirm prompt).

-- slug + generateSlug (from slugField({ useAsSlug: 'name' }))
alter table public.products add column generate_slug boolean default true;
alter table public.products add column slug varchar;
update public.products
  set slug = lower(regexp_replace(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'), '(^-|-$)', '', 'g')),
      generate_slug = true;
alter table public.products alter column slug set not null;
create unique index products_slug_idx on public.products (slug);

-- priceInCents (replaces price)
alter table public.products add column price_in_cents numeric;
update public.products set price_in_cents = round(price * 100);
alter table public.products alter column price_in_cents set not null;
alter table public.products drop column price;

-- origin, tastingNotes (plain optional text fields)
alter table public.products add column origin varchar;
alter table public.products add column tasting_notes varchar;

-- process, roastLevel (single-select -> native postgres enum, per
-- @payloadcms/drizzle traverseFields.js field.type === 'select' handling)
create type public.enum_products_process as enum ('washed', 'natural', 'honey', 'other');
alter table public.products add column process public.enum_products_process;

create type public.enum_products_roast_level as enum ('light', 'medium', 'dark');
alter table public.products add column roast_level public.enum_products_roast_level;
