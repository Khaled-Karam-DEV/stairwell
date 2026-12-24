-- The house from the demo, empty of repairs. Open #/join/landlord-first-link once to become its landlord,
-- and change that code before you run this anywhere public.
with h as (insert into houses (name, landlord_name) values ('14 Marlow Row', 'Nell Archer') returning id),
f as (insert into flats select h.id, v.* from h, (values ('4A', 'Tomasz Wilk', 'bed'), ('4B', 'Ada Brandt', 'living'), ('3A', 'Leila Osman', 'kitchen'), ('3B', 'Ines Carrow', 'bath'),
  ('2A', 'Joan Pettifer', 'living'), ('2B', 'Dev Rahal', 'kitchen'), ('1A', 'Marcus Lund', 'bath'), ('1B', 'Wen Aldous', 'bed')) v),
x as (insert into fixers select h.id, v.* from h, (values ('rosa', 'Rosa Quill', 'Pipes and heating', array['water', 'heating'], 8500), ('bram', 'Bram Otto', 'Electrics', array['light'], 6000), ('idris', 'Idris Vale', 'Windows and doors', array['window'], 7000)) v)
insert into links (hash, house_id, role) select fingerprint('landlord-first-link'), h.id, 'landlord' from h;
