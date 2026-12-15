-- An ID number (microchip, tag, ring) can belong to only one animal, whatever the letter case.
create unique index if not exists animals_identifier_value_key on public.animals (lower(identifier_value)) where identifier_value is not null;
