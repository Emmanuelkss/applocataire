import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TenantForm } from "@/components/tenant-form";
import { PageBody, PageHeader } from "@/components/ui";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Nouveau locataire" };

export default async function NewTenantPage({ searchParams }: PageProps<"/locataires/nouveau">) {
  await requireOwnerId();
  const { logement, message: messageId } = await searchParams;
  const unitId = typeof logement === "string" ? logement : undefined;

  let message: { id: string; from_phone: string; body: string } | undefined;
  if (typeof messageId === "string") {
    if (!isUuid(messageId)) notFound();
    const supabase = await createClient();
    const { data } = await supabase
      .from("unclassified_messages")
      .select("id, from_phone, body")
      .eq("id", messageId)
      .eq("status", "a_classer")
      .maybeSingle();
    if (!data) notFound();
    message = data;
  }

  return (
    <>
      <PageHeader
        title="Nouveau locataire"
        back={
          message
            ? { href: "/a-classer", label: "À classer" }
            : unitId
              ? { href: "/immeubles", label: "Immeubles" }
              : { href: "/locataires", label: "Locataires" }
        }
      />
      <PageBody narrow>
        {message?.body && (
          <blockquote className="rounded-2xl rounded-bl-sm bg-primary-soft px-4 py-3 text-[17px] whitespace-pre-line wrap-anywhere">
            {message.body}
          </blockquote>
        )}
        <TenantForm key={message?.id ?? unitId} unitId={unitId} message={message} />
      </PageBody>
    </>
  );
}
