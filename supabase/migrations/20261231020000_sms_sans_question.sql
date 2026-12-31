-- Retire la question « problème existant ou nouveau ? » posée au locataire. Un
-- message non urgent rejoint sa demande ouverte la plus récente, ou en crée une.

-- Rattache d'abord les messages restés sans réponse à la question, et avise le
-- propriétaire de la demande où ils se trouvent.
do $$
declare
  v_tenant record;
  v_request_id uuid;
  v_body text;
  v_kind text;
begin
  for v_tenant in
    select distinct owner_id, tenant_id from public.messages
    where request_id is null and direction = 'entrant'
  loop
    select id into v_request_id from public.requests
    where owner_id = v_tenant.owner_id and tenant_id = v_tenant.tenant_id and status <> 'regle'
    order by created_at desc limit 1;
    v_kind := 'nouveau_message';
    if v_request_id is null then
      select body into v_body from public.messages
      where tenant_id = v_tenant.tenant_id and request_id is null and direction = 'entrant'
      order by (btrim(body) = ''), created_at limit 1;
      v_request_id := private.create_request(v_tenant.owner_id, v_tenant.tenant_id, v_body, false);
      v_kind := 'nouvelle_demande';
    end if;
    update public.messages set request_id = v_request_id
    where owner_id = v_tenant.owner_id and tenant_id = v_tenant.tenant_id and request_id is null;
    insert into public.owner_notifications (owner_id, request_id, kind)
    values (v_tenant.owner_id, v_request_id, v_kind);
  end loop;
end $$;

-- Remplacées par les avis ci-dessus. Les anciennes lignes restent en historique.
update public.owner_notifications set status = 'ignore'
where kind = 'a_preciser' and status = 'en_attente';

-- Même traitement qu'avant, sans la question. p_choice n'est plus utilisé : il
-- reste pour qu'un serveur pas encore mis à jour puisse appeler la fonction.
create or replace function public.process_inbound_sms(
  p_message_sid text,
  p_from text,
  p_to text,
  p_body text,
  p_media jsonb default '[]',
  p_kind text default 'message',
  p_is_emergency boolean default false,
  p_choice integer default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_owner_id uuid;
  v_tenant public.tenants;
  v_opted_out boolean;
  v_first_contact boolean;
  v_outcome text;
  v_notify text;
  v_message_id uuid;
  v_unclassified_id uuid;
  v_request_id uuid;
begin
  if p_kind not in ('message', 'opt_out', 'opt_in') then
    raise exception 'p_kind invalide : %', p_kind;
  end if;

  insert into public.inbound_sms_log (twilio_sid) values (p_message_sid)
  on conflict do nothing;
  if not found then
    return jsonb_build_object('outcome', 'doublon');
  end if;

  select id into v_owner_id from public.owners where sms_number = p_to;

  if v_owner_id is null then
    -- Les pièces jointes ne sont pas copiées : aucun dossier propriétaire.
    insert into public.unclassified_messages (from_phone, to_phone, body, twilio_sid, urgency)
    values (p_from, p_to, coalesce(p_body, ''), p_message_sid,
            case when p_is_emergency then 'urgente' else 'normale' end);
    return jsonb_build_object('outcome', 'non_attribue');
  end if;

  if p_kind = 'opt_out' then
    insert into public.sms_opt_outs (owner_id, phone) values (v_owner_id, p_from)
    on conflict do nothing;
    return jsonb_build_object('outcome', 'desinscription', 'owner_id', v_owner_id);
  elsif p_kind = 'opt_in' then
    delete from public.sms_opt_outs where owner_id = v_owner_id and phone = p_from;
    return jsonb_build_object('outcome', 'reinscription', 'owner_id', v_owner_id);
  end if;

  v_opted_out := exists (
    select 1 from public.sms_opt_outs where owner_id = v_owner_id and phone = p_from
  );

  -- Le verrou sérialise deux messages simultanés du même locataire.
  select * into v_tenant from public.tenants
  where owner_id = v_owner_id and phone = p_from and active for update;

  if not found then
    v_first_contact := not exists (
      select 1 from public.unclassified_messages
      where owner_id = v_owner_id and from_phone = p_from
        and created_at > now() - interval '24 hours'
    );
    insert into public.unclassified_messages (owner_id, from_phone, to_phone, body, twilio_sid, urgency)
    values (v_owner_id, p_from, p_to, coalesce(p_body, ''), p_message_sid,
            case when p_is_emergency then 'urgente' else 'normale' end)
    returning id into v_unclassified_id;
    v_outcome := 'a_classer';
    if p_is_emergency then
      v_notify := 'urgence';
    elsif v_first_contact then
      v_notify := 'a_classer';
    end if;
  else
    insert into public.messages (owner_id, tenant_id, direction, author, body, twilio_sid, status)
    values (v_owner_id, v_tenant.id, 'entrant', 'locataire', coalesce(p_body, ''), p_message_sid, 'recu')
    returning id into v_message_id;

    if p_is_emergency then
      -- Une urgence a sa propre demande, visible immédiatement.
      select id into v_request_id from public.requests
      where owner_id = v_owner_id and tenant_id = v_tenant.id
        and status <> 'regle' and urgency = 'urgente'
      order by created_at desc limit 1;
      if v_request_id is null then
        v_request_id := private.create_request(v_owner_id, v_tenant.id, p_body, true);
      end if;
      update public.messages set request_id = v_request_id where id = v_message_id;
      v_outcome := 'urgence';
      v_notify := 'urgence';
    else
      -- La demande ouverte la plus récente, sinon une nouvelle.
      select id into v_request_id from public.requests
      where owner_id = v_owner_id and tenant_id = v_tenant.id and status <> 'regle'
      order by created_at desc limit 1;
      if v_request_id is null then
        v_request_id := private.create_request(v_owner_id, v_tenant.id, p_body, false);
        v_outcome := 'nouvelle_demande';
        v_notify := 'nouvelle_demande';
      else
        v_outcome := 'message_ajoute';
        v_notify := 'nouveau_message';
      end if;
      update public.messages set request_id = v_request_id where id = v_message_id;
    end if;
  end if;

  insert into public.attachments (owner_id, message_id, unclassified_message_id, content_type, source_url)
  select v_owner_id, v_message_id, v_unclassified_id, m ->> 'contentType', m ->> 'url'
  from jsonb_array_elements(coalesce(p_media, '[]')) m;

  if v_notify is not null then
    insert into public.owner_notifications (owner_id, request_id, kind)
    values (v_owner_id, v_request_id, v_notify);
  end if;

  return jsonb_build_object(
    'outcome', v_outcome,
    'owner_id', v_owner_id,
    'tenant_id', v_tenant.id,
    'request_id', v_request_id,
    'opted_out', v_opted_out,
    'first_contact', v_first_contact,
    'request_title', (select title from public.requests where id = v_request_id)
  );
end $$;

drop function public.assign_pending_messages(uuid, uuid);
drop function private.settle_pending(uuid, uuid, uuid);
drop table public.tenant_dialogs;
drop index public.messages_pending_idx;
