import Link from "next/link";
import { createTenant, updateTenant } from "@/app/actions/tenants";
import { formatPhone } from "@/lib/format";
import { unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { Field, Form, Select } from "./form";
import { EmptyState, primaryButton } from "./ui";

/** Formulaire de locataire; lit lui-même la liste des logements. */
export async function TenantForm({
  tenant,
  unitId,
  message,
}: {
  tenant?: { id: string; full_name: string; phone: string; unit_id: string };
  unitId?: string;
  message?: { id: string; from_phone: string };
}) {
  const supabase = await createClient();
  const buildings = unwrap(
    await supabase
      .from("buildings")
      .select("id, name, units(id, label)")
      .order("name")
      .order("label", { referencedTable: "units" }),
  );
  // Un locataire est toujours rattaché à un logement.
  if (buildings.every((building) => building.units.length === 0)) {
    return (
      <EmptyState title="Ajoutez d’abord un logement">
        <p>Chaque locataire est relié à un logement. Vous pourrez ensuite enregistrer son nom et son numéro.</p>
        <Link
          href={buildings.length > 0 ? `/immeubles/${buildings[0].id}` : "/immeubles/nouveau"}
          className={primaryButton}
        >
          {buildings.length > 0 ? "Ajouter un logement" : "Ajouter un immeuble"}
        </Link>
      </EmptyState>
    );
  }
  const phone = tenant?.phone ?? message?.from_phone;

  return (
    <Form
      action={tenant ? updateTenant.bind(null, tenant.id) : createTenant.bind(null, message?.id ?? null, Boolean(unitId))}
      submit={tenant ? "Enregistrer" : message ? "Ajouter et relier le message" : "Ajouter le locataire"}
    >
      <Field label="Nom" name="full_name" maxLength={200} autoComplete="off" defaultValue={tenant?.full_name} />
      <Field
        label="Cellulaire"
        hint="Le numéro qu’il utilisera pour vous écrire."
        name="phone"
        type="tel"
        autoComplete="off"
        placeholder="514 555-0101"
        defaultValue={phone && formatPhone(phone)}
      />
      <Select label="Logement" name="unit_id" defaultValue={tenant?.unit_id ?? unitId ?? ""}>
        <option value="">Choisir</option>
        {buildings.map((building) => (
          <optgroup key={building.id} label={building.name}>
            {building.units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {building.name}, logement {unit.label}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
    </Form>
  );
}
