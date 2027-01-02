import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageBody, PageHeader, primaryButton, textLink } from "@/components/ui";
import { formatPhone } from "@/lib/format";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Locataires" };

export default async function TenantsPage() {
  await requireOwnerId();
  const supabase = await createClient();
  const [tenants, optOuts] = await Promise.all([
    supabase
      .from("tenants")
      .select("id, full_name, phone, active, unit:units(label, building:buildings(name))")
      .order("full_name")
      .order("id"),
    supabase.from("sms_opt_outs").select("phone"),
  ]);
  const list = unwrap(tenants);
  const active = list.filter((tenant) => tenant.active);
  const former = list.filter((tenant) => !tenant.active);
  const optedOut = new Set(unwrap(optOuts).map((row) => row.phone));

  return (
    <>
      <PageHeader title="Locataires">
        <p>Un texto est reconnu quand il vient d’un numéro de cette liste.</p>
      </PageHeader>
      <PageBody>
        {active.length === 0 && (
          <EmptyState title="Aucun locataire">
            <p>Enregistrez le nom et le cellulaire de chaque locataire pour reconnaître ses textos.</p>
          </EmptyState>
        )}
        <Link href="/locataires/nouveau" className={`${primaryButton} md:self-start`}>
          <Icon name="plus" />
          Ajouter un locataire
        </Link>
        {active.length > 0 && (
          <ul className="grid gap-x-8 lg:grid-cols-2">
            {active.map((tenant) => (
              <li key={tenant.id} className="border-b border-line py-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="min-w-0 text-lg font-bold wrap-anywhere">{tenant.full_name}</h2>
                  <Link
                    href={`/locataires/${tenant.id}`}
                    aria-label={`Modifier ${tenant.full_name}`}
                    className={textLink}
                  >
                    Modifier
                  </Link>
                </div>
                <p className="text-muted wrap-anywhere">
                  {tenant.unit.building.name}, logement {tenant.unit.label}
                </p>
                <a href={`tel:${tenant.phone}`} className="inline-flex min-h-11 items-center underline">
                  {formatPhone(tenant.phone)}
                </a>
                {optedOut.has(tenant.phone) && (
                  <p className="flex items-start gap-2 rounded-lg bg-urgent-soft px-3 py-2">
                    <Icon name="blocked" className="mt-0.5 size-5 text-urgent" />
                    <span>
                      <strong>Refuse les SMS (STOP).</strong> Appelez plutôt.
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {former.length > 0 && (
          <details className="border-t border-line pt-2">
            <summary className="min-h-11 cursor-pointer py-2 font-bold">Anciens locataires ({former.length})</summary>
            <ul>
              {former.map((tenant) => (
                <li key={tenant.id}>
                  <Link href={`/locataires/${tenant.id}`} className={textLink}>
                    {tenant.full_name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </PageBody>
    </>
  );
}
