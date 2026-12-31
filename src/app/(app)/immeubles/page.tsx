import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageBody, PageHeader, primaryButton, textLink } from "@/components/ui";
import { formatPhone } from "@/lib/format";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Immeubles" };

export default async function BuildingsPage() {
  await requireOwnerId();
  const supabase = await createClient();
  const [buildings, optOuts] = await Promise.all([
    supabase
      .from("buildings")
      .select("id, name, address, units(id, label, tenants(id, full_name, phone, active))")
      .order("name")
      .order("label", { referencedTable: "units" }),
    supabase.from("sms_opt_outs").select("phone"),
  ]);
  const list = unwrap(buildings);
  const optedOut = new Set(unwrap(optOuts).map((row) => row.phone));
  const former = list.flatMap((building) =>
    building.units.flatMap((unit) => unit.tenants.filter((tenant) => !tenant.active)),
  );

  return (
    <>
      <PageHeader title="Immeubles" />
      <PageBody>
        {list.length === 0 && (
          <EmptyState title="Aucun immeuble">
            <p>Ajoutez un immeuble, puis ses logements et ses locataires.</p>
          </EmptyState>
        )}
        <Link href="/immeubles/nouveau" className={`${primaryButton} md:self-start`}>
          <Icon name="plus" />
          Ajouter un immeuble
        </Link>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {list.map((building) => (
            <section key={building.id}>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-primary-soft px-4 py-1.5">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold wrap-anywhere">{building.name}</h2>
                  {building.address && <p className="wrap-anywhere">{building.address}</p>}
                </div>
                <Link href={`/immeubles/${building.id}`} aria-label={`Modifier ${building.name}`} className={textLink}>
                  Modifier
                </Link>
              </div>
              <ul className="px-4">
                {building.units.length === 0 && (
                  <li className="py-3">
                    <Link href={`/immeubles/${building.id}`} className={textLink}>
                      <Icon name="plus" />
                      Ajouter un logement
                    </Link>
                  </li>
                )}
                {building.units.map((unit) => {
                  const tenants = unit.tenants.filter((tenant) => tenant.active);
                  return (
                    <li key={unit.id} className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0">
                      <h3 className="text-muted">Logement {unit.label}</h3>
                      {tenants.map((tenant) => (
                        <div key={tenant.id}>
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-lg font-bold wrap-anywhere">{tenant.full_name}</p>
                            <Link
                              href={`/locataires/${tenant.id}`}
                              aria-label={`Modifier ${tenant.full_name}`}
                              className={textLink}
                            >
                              Modifier
                            </Link>
                          </div>
                          <a href={`tel:${tenant.phone}`} className="inline-flex min-h-11 items-center underline">
                            {formatPhone(tenant.phone)}
                          </a>
                          {optedOut.has(tenant.phone) ? (
                            <p className="flex items-start gap-2 rounded-lg bg-urgent-soft px-3 py-2">
                              <Icon name="blocked" className="mt-0.5 size-5 text-urgent" />
                              <span>
                                <strong>Refuse les SMS (STOP).</strong> Appelez plutôt.
                              </span>
                            </p>
                          ) : (
                            <p className="flex items-center gap-1.5">
                              <Icon name="check" />
                              Peut recevoir des SMS
                            </p>
                          )}
                        </div>
                      ))}
                      <Link
                        href={`/locataires/nouveau?logement=${unit.id}`}
                        aria-label={`Ajouter un locataire au logement ${unit.label}, ${building.name}`}
                        className={`${textLink} self-start`}
                      >
                        <Icon name="plus" />
                        Ajouter un locataire
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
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
