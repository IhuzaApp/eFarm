-- More kinds of record: medication prescribed, offspring born and lost, and procedures such as an amputation.
alter table public.animal_records drop constraint if exists animal_records_record_type_check;
alter table public.animal_records add constraint animal_records_record_type_check
  check (record_type in ('registered', 'listed', 'ownership', 'treatment', 'vaccination', 'check_up', 'weight', 'quantity', 'note', 'medication', 'offspring', 'procedure'));

-- A vet can flag an animal as dangerous, for example after it has attacked a person. Owners cannot set or clear it.
alter table public.animals add column if not exists safety_flag text not null default 'none' check (safety_flag in ('none', 'dangerous'));
alter table public.animals add column if not exists safety_note text;
alter table public.animals add column if not exists safety_flagged_on date;
alter table public.animals add column if not exists safety_flagged_by_name text;
