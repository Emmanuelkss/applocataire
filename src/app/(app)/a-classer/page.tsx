import type { Metadata } from "next";
import Link from "next/link";
import { dismissMessage } from "@/app/actions/tenants";
import { Attachments } from "@/components/attachments";
import { ConfirmButton } from "@/components/form";
import { Icon } from "@/components/icons";
import { EmptyState, PageBody, PageHeader, UrgentBadge, secondaryButton } from "@/components/ui";
import { formatDateTime, formatPhone } from "@/lib/format";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { ClassifyForm } from "./classify-form";

export const metadata: Metadata = { title: "À classer" };

export default async function UnclassifiedPage() {
  await requireOwnerId();
  const supabase = await createClient();
  const [messages, tenants, requests] = await Promise.all([
    supabase
      .from("unclassified_messages")
      .select("id, from_phone, body, urgency, created_at, attachments(id, status, content_type)")
      .eq("status", "a_classer")
      .order("urgency", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("tenants")
      .select("id, full_name, units(label, buildings(name))")
      .eq("active", true)
      .order("full_name"),
    supabase
      .from("requests")
      .select("id, title, tenant_id")
      .neq("status", "regle")
      .order("created_at", { ascending: false }),
  ]);
  const openRequests = unwrap(requests);
  const options = unwrap(tenants).map((tenant) => ({
    id: tenant.id,
    label: `${tenant.full_name}, ${tenant.units.buildings.name}, logement ${tenant.units.label}`,
    openRequests: openRequests.filter((request) => request.tenant_id === tenant.id),
  }));
  const list = unwrap(messages);

  return (
    <>
      <PageHeader title="À classer" back={{ href: "/", label: "Accueil" }}>
        <p className="max-w-prose">
          Ces numéros ne correspondent à aucun de vos locataires. Reliez chaque message à une
          personne, ou archivez-le.
        </p>
      </PageHeader>
      <PageBody>
        {list.length === 0 && (
          <EmptyState title="Tout est classé">
            <p>Les messages de numéros inconnus apparaîtront ici.</p>
          </EmptyState>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {list.map((message) => (
            <article key={message.id} className="flex flex-col gap-4 rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-center gap-x-3">
                <h2 className="text-lg font-bold">{formatPhone(message.from_phone)}</h2>
                {message.urgency === "urgente" && <UrgentBadge />}
                <p className="w-full text-muted">{formatDateTime(message.created_at)}</p>
              </div>
              {message.body && (
                <p className="rounded-2xl rounded-bl-sm bg-primary-soft px-4 py-3 text-[17px] whitespace-pre-line wrap-anywhere">
                  {message.body}
                </p>
              )}
              <Attachments items={message.attachments} />
              {options.length > 0 && <ClassifyForm messageId={message.id} tenants={options} />}
              <Link href={`/locataires/nouveau?message=${message.id}`} className={secondaryButton}>
                <Icon name="plus" />
                C’est un nouveau locataire
              </Link>
              <ConfirmButton
                label="Archiver"
                question="Archiver ce message ? Il disparaîtra de la liste et ne pourra plus être relié."
                confirm="Archiver"
                action={dismissMessage.bind(null, message.id)}
                className="min-h-11 cursor-pointer font-bold text-primary hover:underline"
              />
            </article>
          ))}
        </div>
      </PageBody>
    </>
  );
}
