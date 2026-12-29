-- Schéma du MVP AppLocataire.
--
-- Chaque table porte owner_id. Les clés étrangères composées (owner_id, ...)
-- empêchent de relier une ligne aux données d'un autre propriétaire, même par
-- une erreur dans le code serveur, qui contourne RLS.

create table public.owners (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 200),
  -- Cellulaire personnel qui reçoit les notifications.
  notification_phone text check (notification_phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- Numéro Twilio attribué au propriétaire. Il détermine à qui appartient un
  -- SMS entrant, donc il est attribué par un administrateur seulement.
  sms_number text unique check (sms_number ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now()
);

create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.owners (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  address text not null default '' check (char_length(address) <= 500),
  created_at timestamptz not null default now(),
  unique (owner_id, id)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.owners (id) on delete cascade,
  building_id uuid not null,
  label text not null check (char_length(btrim(label)) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (owner_id, id),
  unique (building_id, label),
  foreign key (owner_id, building_id) references public.buildings (owner_id, id)
);
create index units_owner_building_idx on public.units (owner_id, building_id);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.owners (id) on delete cascade,
  unit_id uuid not null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 200),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- Mettre à false au départ du locataire : l'historique est conservé et le
  -- numéro peut être réattribué.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, unit_id) references public.units (owner_id, id)
);
create unique index tenants_owner_active_phone_key on public.tenants (owner_id, phone) where active;
create index tenants_owner_unit_idx on public.tenants (owner_id, unit_id);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  tenant_id uuid not null,
  -- Logement au moment de la demande.
  unit_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  status text not null default 'nouveau' check (status in ('nouveau', 'en_cours', 'regle')),
  urgency text not null default 'normale' check (urgency in ('normale', 'urgente')),
  notes text not null default '' check (char_length(notes) <= 10000),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz,
  unique (owner_id, id),
  unique (owner_id, tenant_id, id),
  foreign key (owner_id, tenant_id) references public.tenants (owner_id, id),
  foreign key (owner_id, unit_id) references public.units (owner_id, id)
);
create index requests_owner_dashboard_idx on public.requests (owner_id, status, urgency, created_at desc);
create index requests_owner_unit_idx on public.requests (owner_id, unit_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  tenant_id uuid not null,
  -- NULL : le locataire n'a pas encore précisé de quel problème il s'agit.
  request_id uuid,
  direction text not null check (direction in ('entrant', 'sortant')),
  author text not null check (author in ('locataire', 'proprietaire', 'systeme')),
  body text not null default '',
  -- Déduplication : Twilio peut livrer plusieurs fois le même message.
  twilio_sid text unique,
  status text not null check (status in ('recu', 'en_attente', 'envoye', 'echec')),
  error_code text,
  created_at timestamptz not null default clock_timestamp(),
  unique (owner_id, id),
  check ((direction = 'entrant') = (author = 'locataire')),
  check ((direction = 'entrant') = (status = 'recu')),
  foreign key (owner_id, tenant_id) references public.tenants (owner_id, id),
  foreign key (owner_id, tenant_id, request_id) references public.requests (owner_id, tenant_id, id)
);
create index messages_request_idx on public.messages (request_id, created_at);
create index messages_owner_tenant_idx on public.messages (owner_id, tenant_id, created_at);
create index messages_pending_idx on public.messages (tenant_id) where request_id is null;

-- « À classer » : messages dont le numéro ne correspond à aucun locataire actif.
create table public.unclassified_messages (
  id uuid primary key default gen_random_uuid(),
  -- NULL : le numéro Twilio destinataire n'est attribué à personne. Visible par
  -- l'administrateur seulement.
  owner_id uuid references public.owners (id) on delete cascade,
  from_phone text not null,
  to_phone text not null,
  body text not null default '',
  twilio_sid text not null unique,
  urgency text not null default 'normale' check (urgency in ('normale', 'urgente')),
  status text not null default 'a_classer' check (status in ('a_classer', 'classe', 'ignore')),
  message_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  unique (owner_id, id),
  check ((status = 'classe') = (message_id is not null)),
  foreign key (owner_id, message_id) references public.messages (owner_id, id)
);
create index unclassified_owner_status_idx on public.unclassified_messages (owner_id, status, created_at desc);
create index unclassified_owner_phone_idx on public.unclassified_messages (owner_id, from_phone, created_at desc);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  message_id uuid,
  unclassified_message_id uuid,
  content_type text not null,
  -- Adresse d'origine chez Twilio; conservée pour reprendre une copie échouée.
  source_url text not null,
  -- Chemin dans le bucket privé « attachments », rempli quand status = 'stocke'.
  storage_path text unique,
  status text not null default 'en_attente' check (status in ('en_attente', 'stocke', 'echec', 'refuse')),
  attempts integer not null default 0,
  created_at timestamptz not null default clock_timestamp(),
  check (num_nonnulls(message_id, unclassified_message_id) = 1),
  check ((status = 'stocke') = (storage_path is not null)),
  foreign key (owner_id, message_id) references public.messages (owner_id, id),
  foreign key (owner_id, unclassified_message_id) references public.unclassified_messages (owner_id, id)
);
create index attachments_owner_message_idx on public.attachments (owner_id, message_id);
create index attachments_owner_unclassified_idx on public.attachments (owner_id, unclassified_message_id);
create index attachments_pending_idx on public.attachments (created_at) where status = 'en_attente';

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.owners (id) on delete cascade,
  -- Rempli automatiquement à partir de la demande quand request_id est fourni.
  building_id uuid not null,
  request_id uuid,
  amount_cents integer not null check (amount_cents > 0),
  spent_on date not null,
  category text not null check (category in (
    'plomberie', 'electricite', 'chauffage', 'electromenager',
    'peinture', 'serrurerie', 'entretien', 'autre'
  )),
  vendor text not null default '' check (char_length(vendor) <= 200),
  description text not null default '' check (char_length(description) <= 1000),
  -- Chemin facultatif dans le bucket privé « receipts » : {owner_id}/{fichier}.
  storage_path text unique check (storage_path like owner_id::text || '/%'),
  created_at timestamptz not null default now(),
  foreign key (owner_id, building_id) references public.buildings (owner_id, id),
  foreign key (owner_id, request_id) references public.requests (owner_id, id)
);
create index receipts_owner_date_idx on public.receipts (owner_id, spent_on);
create index receipts_owner_building_idx on public.receipts (owner_id, building_id, spent_on);
create index receipts_request_idx on public.receipts (owner_id, request_id);

-- Historique daté d'une demande, écrit par des déclencheurs.
create table public.request_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  request_id uuid not null,
  kind text not null check (kind in ('creation', 'statut', 'urgence', 'recu')),
  old_value text,
  new_value text,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, request_id) references public.requests (owner_id, id)
);
create index request_events_request_idx on public.request_events (owner_id, request_id, created_at);

-- Désinscriptions, par numéro et non par locataire : elles survivent au départ
-- du locataire et couvrent aussi les numéros inconnus.
create table public.sms_opt_outs (
  owner_id uuid not null references public.owners (id) on delete cascade,
  phone text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, phone)
);

-- Notifications SMS au propriétaire (file d'envoi).
create table public.owner_notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  request_id uuid,
  kind text not null check (kind in (
    'nouvelle_demande', 'nouveau_message', 'a_preciser', 'a_classer', 'urgence'
  )),
  status text not null default 'en_attente'
    check (status in ('en_attente', 'en_envoi', 'envoye', 'echec', 'ignore')),
  error_code text,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, request_id) references public.requests (owner_id, id)
);
create index owner_notifications_owner_idx on public.owner_notifications (owner_id, created_at desc);
create index owner_notifications_pending_idx on public.owner_notifications (created_at) where status = 'en_attente';

-- Usage serveur seulement.

create table public.inbound_sms_log (
  twilio_sid text primary key,
  received_at timestamptz not null default now()
);

-- Question « problème existant ou nouveau ? » en attente d'une réponse.
create table public.tenant_dialogs (
  tenant_id uuid primary key,
  owner_id uuid not null references public.owners (id) on delete cascade,
  -- Demandes proposées, dans l'ordre : la réponse 1 désigne options[1].
  options uuid[] not null,
  created_at timestamptz not null default now(),
  foreign key (owner_id, tenant_id) references public.tenants (owner_id, id) on delete cascade
);

-- Déclencheurs

create schema if not exists private;
revoke all on schema private from public;

create function private.create_owner_for_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.owners (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 200))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.create_owner_for_user();

create function private.touch_request() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if new.status is distinct from old.status then
    new.resolved_at := case when new.status = 'regle' then clock_timestamp() end;
  end if;
  return new;
end $$;
create trigger requests_touch before update on public.requests
  for each row execute function private.touch_request();

create function private.log_request_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.request_events (owner_id, request_id, kind, new_value)
    values (new.owner_id, new.id, 'creation', new.status);
    return null;
  end if;
  if new.status is distinct from old.status then
    insert into public.request_events (owner_id, request_id, kind, old_value, new_value)
    values (new.owner_id, new.id, 'statut', old.status, new.status);
  end if;
  if new.urgency is distinct from old.urgency then
    insert into public.request_events (owner_id, request_id, kind, old_value, new_value)
    values (new.owner_id, new.id, 'urgence', old.urgency, new.urgency);
  end if;
  return null;
end $$;
create trigger requests_log after insert or update on public.requests
  for each row execute function private.log_request_event();

create function private.set_receipt_building() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.request_id is not null then
    select u.building_id into new.building_id
    from public.requests r join public.units u on u.id = r.unit_id
    where r.id = new.request_id and r.owner_id = new.owner_id;
  end if;
  return new;
end $$;
create trigger receipts_set_building before insert or update on public.receipts
  for each row execute function private.set_receipt_building();

create function private.log_receipt_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.request_id is not null then
    insert into public.request_events (owner_id, request_id, kind, new_value)
    values (new.owner_id, new.request_id, 'recu', new.amount_cents::text);
  end if;
  return null;
end $$;
create trigger receipts_log after insert on public.receipts
  for each row execute function private.log_receipt_event();
