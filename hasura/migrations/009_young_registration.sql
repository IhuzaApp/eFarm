-- Young born or hatched can be registered in the registry. Mammals get an ID each, while chicks, fish and the like come as one batch with one ID.
alter table public.animal_categories add column if not exists young_registration text not null default 'individual' check (young_registration in ('individual', 'batch'));
update public.animal_categories set young_registration = 'batch' where slug in ('chickens', 'ducks', 'fish', 'birds');

-- The parent an animal was born to, so the family can be traced.
alter table public.animals add column if not exists parent_animal_id uuid references public.animals (id) on delete set null;
create index if not exists animals_parent_idx on public.animals (parent_animal_id);
