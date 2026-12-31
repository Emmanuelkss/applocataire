import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addUnit, deleteBuilding, deleteUnit, renameUnit } from "@/app/actions/buildings";
import { BuildingForm } from "@/components/building-form";
import { ConfirmButton, Field, Form } from "@/components/form";
import { Icon } from "@/components/icons";
import { PageBody, PageHeader, textLink } from "@/components/ui";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Modifier l’immeuble" };

export default async function BuildingPage({ params }: PageProps<"/immeubles/[id]">) {
  await requireOwnerId();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const { data: building, error } = await supabase
    .from("buildings")
    .select("id, name, address, units(id, label)")
    .eq("id", id)
    .order("label", { referencedTable: "units" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!building) notFound();

  return (
    <>
      <PageHeader title={building.name} back={{ href: "/immeubles", label: "Immeubles" }} />
      <PageBody narrow>
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Logements</h2>
          {building.units.length === 0 && <p>Aucun logement pour le moment.</p>}
          <ul>
            {building.units.map((unit) => (
              <li key={unit.id} className="border-b border-line py-1">
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">Logement {unit.label}</summary>
                  <div className="flex flex-col gap-3 pt-2 pb-4">
                    <Link href={`/locataires/nouveau?logement=${unit.id}`} className={`${textLink} self-start`}>
                      <Icon name="plus" />
                      Ajouter un locataire
                    </Link>
                    <Form action={renameUnit.bind(null, unit.id)} submit="Renommer" secondary>
                      <Field label="Numéro ou nom" name="label" maxLength={100} defaultValue={unit.label} />
                    </Form>
                    <ConfirmButton
                      label="Supprimer ce logement"
                      question={`Supprimer le logement ${unit.label} ?`}
                      confirm="Supprimer"
                      action={deleteUnit.bind(null, unit.id)}
                      className="min-h-11 cursor-pointer font-bold text-urgent hover:underline"
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <Form action={addUnit.bind(null, id)} submit="Ajouter le logement" resetOnSuccess>
            <Field label="Nouveau logement" hint="Son numéro ou son nom, par exemple 3 ou Sous-sol." name="label" maxLength={100} autoComplete="off" />
          </Form>
        </section>
        <section className="flex flex-col gap-3 border-t border-line pt-5">
          <h2 className="text-xl font-bold">Nom et adresse</h2>
          <BuildingForm building={building} />
          <ConfirmButton
            label="Supprimer l’immeuble"
            question={`Supprimer ${building.name} ?`}
            confirm="Supprimer"
            action={deleteBuilding.bind(null, id)}
            className="min-h-11 cursor-pointer font-bold text-urgent hover:underline"
          />
        </section>
      </PageBody>
    </>
  );
}
