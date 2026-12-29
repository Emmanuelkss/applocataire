-- Fonctions appelées par l'API (supabase.rpc). Les fonctions « private » ne sont
-- pas exposées.

create function private.create_request(
  p_owner_id uuid, p_tenant_id uuid, p_body text, p_urgent boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_title text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if v_title = '' then
    v_title := 'Photo sans texte';
  elsif char_length(v_title) > 80 then
    v_title := left(v_title, 79) || '…';
  end if;
  insert into public.requests (owner_id, tenant_id, unit_id, title, urgency)
  select t.owner_id, t.id, t.unit_id, v_title, case when p_urgent then 'urgente' else 'normale' end
  from public.tenants t where t.id = p_tenant_id and t.owner_id = p_owner_id
  returning id into strict v_id;
  return v_id;
end $$;

-- Rattache les messages en attente d'un locataire à une demande, ou en crée une.
create function private.settle_pending(
  p_owner_id uuid, p_tenant_id uuid, p_request_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_request_id uuid := p_request_id;
  v_body text;
begin
  if v_request_id is null then
    select body into v_body from public.messages
    where tenant_id = p_tenant_id and request_id is null and direction = 'entrant'
    order by (btrim(body) = ''), created_at limit 1;
    v_request_id := private.create_request(p_owner_id, p_tenant_id, v_body, false);
  end if;
  update public.messages set request_id = v_request_id
  where tenant_id = p_tenant_id and owner_id = p_owner_id and request_id is null;
  delete from public.tenant_dialogs where tenant_id = p_tenant_id;
  return v_request_id;
end $$;

-- Enregistre un SMS entrant en une seule transaction. Si une étape échoue, rien
-- n'est conservé (journal de déduplication compris) et Twilio peut réessayer.
--
-- p_kind   : 'message', 'opt_out' ou 'opt_in'
-- p_choice : réponse à la question en cours. 0 = nouveau problème, 1..n = demande
--            proposée, -1 = « existant » (valide si une seule est proposée).
create function public.process_inbound_sms(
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
  v_choice integer;
  v_options uuid[];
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
      -- Jamais de question : la demande urgente est visible immédiatement.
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
      select options into v_options from public.tenant_dialogs where tenant_id = v_tenant.id;
      v_choice := case
        when v_options is null then null
        when p_choice = -1 and cardinality(v_options) = 1 then 1
        when p_choice between 0 and cardinality(v_options) then p_choice
      end;

      if v_choice = 0 then
        v_request_id := private.settle_pending(v_owner_id, v_tenant.id, null);
        v_outcome := 'nouvelle_demande';
        v_notify := 'nouvelle_demande';
      elsif v_choice > 0 then
        v_request_id := private.settle_pending(v_owner_id, v_tenant.id, v_options[v_choice]);
        v_outcome := 'message_ajoute';
        v_notify := 'nouveau_message';
      else
        select array_agg(id order by created_at desc) into v_options from (
          select id, created_at from public.requests
          where owner_id = v_owner_id and tenant_id = v_tenant.id and status <> 'regle'
          order by created_at desc limit 5
        ) recent;
        if v_options is null then
          -- Reprend aussi d'éventuels messages restés sans précision.
          v_request_id := private.settle_pending(v_owner_id, v_tenant.id, null);
          v_outcome := 'nouvelle_demande';
          v_notify := 'nouvelle_demande';
        else
          v_outcome := 'precision_demandee';
          insert into public.tenant_dialogs (tenant_id, owner_id, options)
          values (v_tenant.id, v_owner_id, v_options)
          on conflict (tenant_id) do nothing;
          if found then
            v_notify := 'a_preciser';
          else
            update public.tenant_dialogs set options = v_options where tenant_id = v_tenant.id;
          end if;
        end if;
      end if;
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
    'request_title', (select title from public.requests where id = v_request_id),
    'options', case when v_outcome = 'precision_demandee' then (
      select jsonb_agg(r.title order by o.position)
      from unnest(v_options) with ordinality o (id, position)
      join public.requests r on r.id = o.id
    ) end
  );
end $$;

-- « À classer » → conversation d'un locataire. Sans p_request_id, crée une
-- nouvelle demande. Retourne l'identifiant de la demande.
create function public.classify_message(
  p_unclassified_id uuid, p_tenant_id uuid, p_request_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_owner_id uuid := auth.uid();
  v_source public.unclassified_messages;
  v_request_id uuid := p_request_id;
  v_message_id uuid;
begin
  select * into v_source from public.unclassified_messages
  where id = p_unclassified_id and owner_id = v_owner_id and status = 'a_classer' for update;
  if not found then
    raise exception 'Message à classer introuvable' using errcode = 'PT404';
  end if;
  perform 1 from public.tenants where id = p_tenant_id and owner_id = v_owner_id;
  if not found then
    raise exception 'Locataire introuvable' using errcode = 'PT404';
  end if;
  if v_request_id is null then
    v_request_id := private.create_request(
      v_owner_id, p_tenant_id, v_source.body, v_source.urgency = 'urgente');
  else
    perform 1 from public.requests
    where id = v_request_id and owner_id = v_owner_id and tenant_id = p_tenant_id;
    if not found then
      raise exception 'Demande introuvable pour ce locataire' using errcode = 'PT404';
    end if;
  end if;

  insert into public.messages
    (owner_id, tenant_id, request_id, direction, author, body, twilio_sid, status, created_at)
  values (v_owner_id, p_tenant_id, v_request_id, 'entrant', 'locataire', v_source.body,
          v_source.twilio_sid, 'recu', v_source.created_at)
  returning id into v_message_id;
  update public.attachments set message_id = v_message_id, unclassified_message_id = null
  where owner_id = v_owner_id and unclassified_message_id = v_source.id;
  update public.unclassified_messages set status = 'classe', message_id = v_message_id
  where id = v_source.id;
  return v_request_id;
end $$;

create function public.dismiss_message(p_unclassified_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.unclassified_messages set status = 'ignore'
  where id = p_unclassified_id and owner_id = auth.uid() and status = 'a_classer';
  if not found then
    raise exception 'Message à classer introuvable' using errcode = 'PT404';
  end if;
end $$;

-- Quand le locataire ne précise pas son problème, le propriétaire peut trancher.
create function public.assign_pending_messages(
  p_tenant_id uuid, p_request_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_owner_id uuid := auth.uid();
begin
  perform 1 from public.tenants where id = p_tenant_id and owner_id = v_owner_id for update;
  if not found then
    raise exception 'Locataire introuvable' using errcode = 'PT404';
  end if;
  perform 1 from public.messages
  where tenant_id = p_tenant_id and request_id is null and direction = 'entrant';
  if not found then
    raise exception 'Aucun message en attente' using errcode = 'PT404';
  end if;
  if p_request_id is not null then
    perform 1 from public.requests
    where id = p_request_id and owner_id = v_owner_id and tenant_id = p_tenant_id;
    if not found then
      raise exception 'Demande introuvable pour ce locataire' using errcode = 'PT404';
    end if;
  end if;
  return private.settle_pending(v_owner_id, p_tenant_id, p_request_id);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
  public.process_inbound_sms(text, text, text, text, jsonb, text, boolean, integer),
  public.classify_message(uuid, uuid, uuid),
  public.dismiss_message(uuid),
  public.assign_pending_messages(uuid, uuid)
from public, anon, authenticated;

-- Réservée au serveur : elle fait confiance au numéro reçu en argument.
grant execute on function
  public.process_inbound_sms(text, text, text, text, jsonb, text, boolean, integer)
to service_role;
grant execute on function
  public.classify_message(uuid, uuid, uuid),
  public.dismiss_message(uuid),
  public.assign_pending_messages(uuid, uuid)
to authenticated;
