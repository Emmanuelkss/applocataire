-- Données fictives pour la démo. Aucune vraie personne, aucun vrai numéro.
-- À lancer après les migrations et la création du compte demo@example.com.
-- Peut être relancé : les lignes déjà présentes ne sont pas recréées.

do $$
declare
  proprio uuid;
begin
  select id into proprio from auth.users where email = 'demo@example.com';
  if proprio is null then
    raise exception 'Crée d''abord le compte demo@example.com';
  end if;

  update public.owners
  set full_name = 'Camille Tremblay', sms_number = '+15145550100'
  where id = proprio;

  insert into public.buildings (id, owner_id, name, address) values
    ('10000000-0000-4000-8000-000000000001', proprio, 'Les Érables', '120 rue de la Ponyet, Montréal'),
    ('10000000-0000-4000-8000-000000000002', proprio, 'Le Riverain', '45 avenue de la Démo, Laval')
  on conflict (id) do nothing;

  insert into public.units (id, owner_id, building_id, label) values
    ('20000000-0000-4000-8000-000000000001', proprio, '10000000-0000-4000-8000-000000000001', '1'),
    ('20000000-0000-4000-8000-000000000002', proprio, '10000000-0000-4000-8000-000000000001', '2'),
    ('20000000-0000-4000-8000-000000000003', proprio, '10000000-0000-4000-8000-000000000001', '3'),
    ('20000000-0000-4000-8000-000000000004', proprio, '10000000-0000-4000-8000-000000000002', 'A'),
    ('20000000-0000-4000-8000-000000000005', proprio, '10000000-0000-4000-8000-000000000002', 'B')
  on conflict (id) do nothing;

  insert into public.tenants (id, owner_id, unit_id, full_name, phone) values
    ('30000000-0000-4000-8000-000000000001', proprio, '20000000-0000-4000-8000-000000000001', 'Yann Kouadio', '+15145550101'),
    ('30000000-0000-4000-8000-000000000002', proprio, '20000000-0000-4000-8000-000000000002', 'Sam Lvsq', '+15145550102'),
    ('30000000-0000-4000-8000-000000000003', proprio, '20000000-0000-4000-8000-000000000003', 'Eminike Iketchuku', '+15145550103'),
    ('30000000-0000-4000-8000-000000000004', proprio, '20000000-0000-4000-8000-000000000004', 'Sofia Rossi', '+15145550104'),
    ('30000000-0000-4000-8000-000000000005', proprio, '20000000-0000-4000-8000-000000000005', 'Karim Benali', '+15145550105')
  on conflict (id) do nothing;

  insert into public.requests (id, owner_id, tenant_id, unit_id, title, status, urgency, created_at, resolved_at) values
    ('40000000-0000-4000-8000-000000000001', proprio, '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Robinet de la cuisine qui coule', 'nouveau', 'normale', '2026-12-28 09:15-05', null),
    ('40000000-0000-4000-8000-000000000002', proprio, '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Chauffage en panne', 'en_cours', 'urgente', '2026-12-27 18:40-05', null),
    ('40000000-0000-4000-8000-000000000003', proprio, '30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'Serrure difficile à ouvrir', 'regle', 'normale', '2026-12-10 11:00-05', '2026-12-14 15:30-05'),
    ('40000000-0000-4000-8000-000000000004', proprio, '30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', 'Prise électrique qui ne marche plus', 'en_cours', 'normale', '2026-12-20 13:20-05', null)
  on conflict (id) do nothing;

  -- Les montants sont en cents : 18500 = 185,00 $.
  insert into public.receipts (id, owner_id, building_id, spent_on, category, amount_cents, description) values
    ('50000000-0000-4000-8000-000000000001', proprio, '10000000-0000-4000-8000-000000000001', '2025-03-12', 'plomberie', 18500, 'Réparation d''un tuyau'),
    ('50000000-0000-4000-8000-000000000002', proprio, '10000000-0000-4000-8000-000000000001', '2025-06-20', 'peinture', 32000, 'Peinture du couloir'),
    ('50000000-0000-4000-8000-000000000003', proprio, '10000000-0000-4000-8000-000000000002', '2025-09-05', 'electromenager', 64000, 'Réfrigérateur'),
    ('50000000-0000-4000-8000-000000000004', proprio, '10000000-0000-4000-8000-000000000002', '2025-11-18', 'entretien', 9550, 'Ménage des espaces communs'),
    ('50000000-0000-4000-8000-000000000005', proprio, '10000000-0000-4000-8000-000000000001', '2026-02-02', 'chauffage', 41000, 'Entretien de la chaudière'),
    ('50000000-0000-4000-8000-000000000006', proprio, '10000000-0000-4000-8000-000000000001', '2026-05-14', 'serrurerie', 14275, 'Nouvelle serrure'),
    ('50000000-0000-4000-8000-000000000007', proprio, '10000000-0000-4000-8000-000000000002', '2026-08-27', 'electricite', 27525, 'Remplacement d''une prise'),
    ('50000000-0000-4000-8000-000000000008', proprio, '10000000-0000-4000-8000-000000000002', '2026-10-09', 'entretien', 8800, 'Ramassage des feuilles')
  on conflict (id) do nothing;
end $$;