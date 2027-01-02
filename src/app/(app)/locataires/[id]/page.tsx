import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setTenantActive } from "@/app/actions/tenants";
import { ConfirmButton } from "@/components/form";
import { TenantForm } from "@/components/tenant-form";
import { Notice, PageBody, PageHeader } from "@/components/ui";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Locataire" };

export default async function TenantPage({ params }: PageProps<"/locataires/[id]">) {
  await requireOwnerId();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const { data: tenant, error } = await supabase
    .from("tenants")
    .select("id, full_name, phone, unit_id, active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!tenant) notFound();
  const optedOut =
    unwrap(await supabase.from("sms_opt_outs").select("phone").eq("phone", tenant.phone)).length > 0;

  return (
    <>
      <PageHeader title={tenant.full_name} back={{ href: "/locataires", label: "Locataires" }} />
      <PageBody narrow>
        {optedOut && (
          <Notice tone="alert" icon="blocked">
            <strong>Refuse les SMS (STOP).</strong> Seul le locataire peut changer d’avis, en envoyant
            START à votre numéro.
          </Notice>
        )}
        {!tenant.active && <Notice icon="user">Ancien locataire. Ses SMS arrivent dans « À classer ».</Notice>}
        <TenantForm tenant={tenant} />
        <div className="border-t border-line pt-5">
          <ConfirmButton
            key={String(tenant.active)}
            label={tenant.active ? "Ce locataire est parti" : "Remettre comme locataire actif"}
            question={
              tenant.active
                ? "Confirmer son départ ? Ses demandes restent dans l’historique."
                : "Remettre cette personne parmi les locataires actifs ?"
            }
            confirm="Confirmer"
            action={setTenantActive.bind(null, id, !tenant.active)}
          />
        </div>
      </PageBody>
    </>
  );
}
