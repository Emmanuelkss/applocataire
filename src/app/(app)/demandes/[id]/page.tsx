import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveNotes } from "@/app/actions/requests";
import { Attachments } from "@/components/attachments";
import { Form, TextArea } from "@/components/form";
import { ReceiptForm } from "@/components/receipt-form";
import { Notice, PageBody, PageHeader, textLink } from "@/components/ui";
import { formatDateTime, formatDay, formatMoney, formatPhone, today } from "@/lib/format";
import { categoryLabel, eventLabel } from "@/lib/labels";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import { Progress } from "./progress";
import { ReplyForm } from "./reply-form";
import { Sections } from "./sections";

export const metadata: Metadata = { title: "Demande" };

const AUTHORS: Record<string, string> = { proprietaire: "Vous", systeme: "Réponse automatique" };

export default async function RequestPage({ params }: PageProps<"/demandes/[id]">) {
  const ownerId = await requireOwnerId();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: request, error } = await supabase
    .from("requests")
    .select(
      "id, title, status, urgency, notes, tenants(full_name, phone), units(label, buildings(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!request) notFound();
  const tenant = request.tenants;

  const [messages, events, receipts, optOut, owner] = await Promise.all([
    supabase
      .from("messages")
      .select("id, author, body, status, created_at, attachments(id, status, content_type)")
      .eq("request_id", id)
      .order("created_at"),
    supabase
      .from("request_events")
      .select("id, kind, new_value, created_at")
      .eq("request_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("receipts")
      .select("id, amount_cents, spent_on, category, storage_path")
      .eq("request_id", id)
      .order("spent_on", { ascending: false }),
    supabase.from("sms_opt_outs").select("phone").eq("phone", tenant.phone),
    supabase.from("owners").select("sms_number").eq("id", ownerId).single(),
  ]);
  const receiptList = unwrap(receipts);
  const optedOut = unwrap(optOut).length > 0;

  const conversation = (
    <>
      <ol className="flex flex-col gap-4">
        {unwrap(messages).map((message) => {
          const fromTenant = message.author === "locataire";
          return (
            <li key={message.id} className={`flex flex-col gap-1.5 ${fromTenant ? "items-start pr-8" : "items-end pl-8"}`}>
              <p className="text-muted">
                {AUTHORS[message.author] ?? tenant.full_name}, {formatDateTime(message.created_at)}
              </p>
              {message.body && (
                <p
                  className={`rounded-2xl px-4 py-3 text-[17px] whitespace-pre-line wrap-anywhere ${fromTenant ? "rounded-bl-sm bg-primary-soft" : message.author === "systeme" ? "rounded-br-sm bg-done" : "rounded-br-sm bg-primary text-white"}`}
                >
                  {message.body}
                </p>
              )}
              <Attachments items={message.attachments} />
              {message.status === "echec" && <p className="font-semibold text-urgent">Non envoyé</p>}
              {message.status === "en_attente" && <p className="text-muted">Envoi en cours</p>}
            </li>
          );
        })}
      </ol>
      {optedOut ? (
        <Notice tone="alert" icon="blocked">
          <strong>{tenant.full_name} refuse les SMS (STOP).</strong> Appelez au{" "}
          <a href={`tel:${tenant.phone}`} className="font-bold underline">
            {formatPhone(tenant.phone)}
          </a>
          .
        </Notice>
      ) : unwrap(owner).sms_number ? (
        <ReplyForm requestId={id} tenantName={tenant.full_name} />
      ) : (
        <Notice icon="phone">
          Vous pourrez répondre ici quand un numéro SMS sera attribué à votre compte.
        </Notice>
      )}
    </>
  );

  return (
    <>
      <PageHeader title={request.title} back={{ href: "/demandes", label: "Demandes" }}>
        <p className="wrap-anywhere">
          {tenant.full_name}, {request.units.buildings.name}, logement {request.units.label}
        </p>
        <a href={`tel:${tenant.phone}`} className="inline-flex min-h-11 items-center self-start font-semibold underline">
          Appeler le {formatPhone(tenant.phone)}
        </a>
      </PageHeader>
      <PageBody>
        <Sections
          top={
            <Progress
              id={id}
              status={request.status}
              urgent={request.urgency === "urgente"}
              hasReceipt={receiptList.length > 0}
            />
          }
          sections={[
            { id: "messages", label: "Messages", content: conversation },
            {
              id: "notes",
              label: "Notes",
              content: (
                <Form action={saveNotes.bind(null, id)} submit="Enregistrer les notes" secondary>
                  <TextArea
                    label="Notes privées"
                    hint="Le locataire ne les voit pas."
                    name="notes"
                    rows={5}
                    defaultValue={request.notes}
                  />
                </Form>
              ),
            },
            {
              id: "recus",
              label: "Reçus",
              content: (
                <>
                  {receiptList.length > 0 && (
                    <ul className="flex flex-col">
                      {receiptList.map((receipt) => (
                        <li key={receipt.id} className="flex items-center justify-between gap-3 border-b border-line py-2">
                          <span className="flex flex-col">
                            <strong className="text-lg">{formatMoney(receipt.amount_cents)}</strong>
                            <span>
                              {categoryLabel(receipt.category)}, {formatDay(receipt.spent_on)}
                            </span>
                          </span>
                          <Link href={`/recus/${receipt.id}`} className={textLink}>
                            Ouvrir
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ReceiptForm ownerId={ownerId} today={today()} requestId={id} />
                </>
              ),
            },
            {
              id: "historique",
              label: "Historique",
              content: (
                <ol className="flex flex-col">
                  {unwrap(events).map((event) => (
                    <li key={event.id} className="flex flex-col border-b border-line py-2.5">
                      <span className="font-semibold">{eventLabel(event)}</span>
                      <span className="text-muted">{formatDateTime(event.created_at)}</span>
                    </li>
                  ))}
                </ol>
              ),
            },
          ]}
        />
      </PageBody>
    </>
  );
}
