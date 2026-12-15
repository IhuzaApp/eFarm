-- The product is now called eFarm. Stored identifiers and author names that used the old name are updated to match.
-- Animal IDs and sample order numbers move from the PC- prefix to EF-. Re-running this does nothing once they are changed.
update public.animals set public_id = 'EF-' || substr(public_id, 4) where public_id like 'PC-%';
update public.orders set order_number = 'EF-' || substr(order_number, 4) where order_number ~ '^PC-[0-9]{4}$';
update public.vet_bookings set animal_public_id = 'EF-' || substr(animal_public_id, 4) where animal_public_id like 'PC-%';
update public.animal_records set recorded_by_name = 'eFarm' where recorded_by_name = 'PetConnect';
update public.wallet_transactions set description = replace(description, 'PetConnect', 'eFarm') where description like '%PetConnect%';
update public.wallet_transactions set counterparty = 'eFarm' where counterparty = 'PetConnect';
