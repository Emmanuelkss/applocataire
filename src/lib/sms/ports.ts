/**
 * Contrats entre le traitement des SMS et l'extérieur. Le webhook Twilio, le
 * simulateur et les tests utilisent le même traitement avec des
 * implémentations différentes. Voir docs/contrats.md.
 */

export type InboundMedia = { url: string; contentType: string };

export type InboundSms = {
  messageSid: string;
  /** Numéro E.164 de l'expéditeur. */
  from: string;
  /** Numéro E.164 attribué au propriétaire (owners.sms_number). */
  to: string;
  body: string;
  media: InboundMedia[];
  optOutType?: string;
};

export type InboundOutcome =
  | "doublon"
  | "non_attribue"
  | "desinscription"
  | "reinscription"
  | "a_classer"
  | "nouvelle_demande"
  | "message_ajoute"
  | "precision_demandee"
  | "urgence";

/** Résultat de la fonction SQL process_inbound_sms. */
export type InboundResult = {
  outcome: InboundOutcome;
  owner_id?: string | null;
  tenant_id?: string | null;
  request_id?: string | null;
  request_title?: string | null;
  opted_out?: boolean;
  first_contact?: boolean | null;
  options?: string[] | null;
};

export type ProcessInboundArgs = {
  p_message_sid: string;
  p_from: string;
  p_to: string;
  p_body: string;
  p_media: InboundMedia[];
  p_kind: "message" | "opt_out" | "opt_in";
  p_is_emergency: boolean;
  p_choice: number | null;
};

export type PendingAttachment = {
  id: string;
  owner_id: string;
  source_url: string;
  content_type: string;
  attempts: number;
};

export type NotificationKind =
  | "nouvelle_demande"
  | "nouveau_message"
  | "a_preciser"
  | "a_classer"
  | "urgence";

export type ClaimedNotification = {
  id: string;
  kind: NotificationKind;
  request_id: string | null;
  request_title: string | null;
  /** Null si le propriétaire n'a pas de numéro configuré ou s'est désinscrit. */
  route: { from: string; to: string } | null;
};

export type ReplyTarget = {
  owner_id: string;
  tenant_id: string;
  request_id: string;
  from: string | null;
  to: string;
  opted_out: boolean;
};

export type SentMessage = {
  id: string;
  request_id: string | null;
  body: string;
  status: "envoye" | "echec";
  error_code: string | null;
  created_at: string;
};

export interface SmsStore {
  processInbound(args: ProcessInboundArgs): Promise<InboundResult>;
  /** Ajoute la réponse automatique à la conversation. */
  recordAutoReply(result: InboundResult, body: string): Promise<void>;

  listPendingAttachments(limit: number): Promise<PendingAttachment[]>;
  saveAttachment(attachment: PendingAttachment, path: string, media: DownloadedMedia): Promise<void>;
  failAttachment(attachment: PendingAttachment, status: "en_attente" | "echec" | "refuse"): Promise<void>;

  /** Réserve les notifications en attente, pour ne jamais en envoyer deux fois. */
  claimNotifications(limit: number): Promise<ClaimedNotification[]>;
  finishNotification(id: string, status: "envoye" | "echec" | "ignore", errorCode?: string): Promise<void>;

  getReplyTarget(ownerId: string, requestId: string): Promise<ReplyTarget | null>;
  createOwnerMessage(target: ReplyTarget, body: string): Promise<string>;
  finishOwnerMessage(
    id: string,
    result: { status: "envoye"; sid: string } | { status: "echec"; errorCode: string },
  ): Promise<SentMessage>;
  recordOptOut(ownerId: string, phone: string): Promise<void>;
}

export type SendResult = { ok: true; sid: string } | { ok: false; errorCode: string };

export interface SmsSender {
  send(sms: { from: string; to: string; body: string }): Promise<SendResult>;
}

export type DownloadedMedia = { data: Uint8Array; contentType: string };

export interface MediaFetcher {
  /** Lève une erreur si le téléchargement échoue et mérite un nouvel essai. */
  fetch(url: string): Promise<DownloadedMedia>;
}

export type SmsDeps = {
  store: SmsStore;
  sender: SmsSender;
  media: MediaFetcher;
  /** Adresse publique de l'application, sans barre oblique finale. */
  baseUrl: string;
};
