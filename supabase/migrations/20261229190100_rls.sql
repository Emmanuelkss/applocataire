-- Accès : RLS filtre les lignes, les GRANT limitent les opérations et colonnes.
-- Les droits par défaut varient selon l'âge du projet Supabase : on retire tout,
-- puis on accorde explicitement.

revoke all on
  public.owners, public.buildings, public.units, public.tenants, public.requests,
  public.messages, public.unclassified_messages, public.attachments, public.receipts,
  public.request_events, public.sms_opt_outs, public.owner_notifications,
  public.inbound_sms_log, public.tenant_dialogs
from public, anon, authenticated;

grant select, insert, update, delete on
  public.owners, public.buildings, public.units, public.tenants, public.requests,
  public.messages, public.unclassified_messages, public.attachments, public.receipts,
  public.request_events, public.sms_opt_outs, public.owner_notifications,
  public.inbound_sms_log, public.tenant_dialogs
to service_role;

alter table public.owners enable row level security;
alter table public.buildings enable row level security;
alter table public.units enable row level security;
alter table public.tenants enable row level security;
alter table public.requests enable row level security;
alter table public.messages enable row level security;
alter table public.unclassified_messages enable row level security;
alter table public.attachments enable row level security;
alter table public.receipts enable row level security;
alter table public.request_events enable row level security;
alter table public.sms_opt_outs enable row level security;
alter table public.owner_notifications enable row level security;
-- Aucune politique sur ces deux tables : seul le serveur y accède.
alter table public.inbound_sms_log enable row level security;
alter table public.tenant_dialogs enable row level security;

-- Profil : sms_number n'est pas modifiable par le propriétaire.
grant select, update (full_name, notification_phone) on public.owners to authenticated;
create policy owners_select on public.owners for select to authenticated
  using (id = (select auth.uid()));
create policy owners_update on public.owners for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Données gérées directement par le propriétaire.
grant select, insert, update, delete on
  public.buildings, public.units, public.tenants, public.receipts to authenticated;
create policy buildings_all on public.buildings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy units_all on public.units for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy tenants_all on public.tenants for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy receipts_all on public.receipts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Une demande naît d'un message; le propriétaire en modifie seulement le suivi.
grant select, update (title, status, urgency, notes) on public.requests to authenticated;
create policy requests_select on public.requests for select to authenticated
  using (owner_id = (select auth.uid()));
create policy requests_update on public.requests for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Lecture seule : écrit par le serveur, les fonctions ou les déclencheurs.
grant select on
  public.messages, public.unclassified_messages, public.attachments,
  public.request_events, public.sms_opt_outs, public.owner_notifications to authenticated;
create policy messages_select on public.messages for select to authenticated
  using (owner_id = (select auth.uid()));
create policy unclassified_select on public.unclassified_messages for select to authenticated
  using (owner_id = (select auth.uid()));
create policy attachments_select on public.attachments for select to authenticated
  using (owner_id = (select auth.uid()));
create policy request_events_select on public.request_events for select to authenticated
  using (owner_id = (select auth.uid()));
create policy sms_opt_outs_select on public.sms_opt_outs for select to authenticated
  using (owner_id = (select auth.uid()));
create policy owner_notifications_select on public.owner_notifications for select to authenticated
  using (owner_id = (select auth.uid()));
