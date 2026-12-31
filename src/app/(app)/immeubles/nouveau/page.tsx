import type { Metadata } from "next";
import { BuildingForm } from "@/components/building-form";
import { PageBody, PageHeader } from "@/components/ui";
import { requireOwnerId } from "@/lib/owner";

export const metadata: Metadata = { title: "Nouvel immeuble" };

export default async function NewBuildingPage() {
  await requireOwnerId();
  return (
    <>
      <PageHeader title="Nouvel immeuble" back={{ href: "/immeubles", label: "Immeubles" }} />
      <PageBody narrow>
        <BuildingForm />
        <p className="text-muted">Vous ajouterez ses logements à l’étape suivante.</p>
      </PageBody>
    </>
  );
}
