import { saveBuilding } from "@/app/actions/buildings";
import { Field, Form } from "./form";

export function BuildingForm({ building }: { building?: { id: string; name: string; address: string } }) {
  return (
    <Form
      action={saveBuilding.bind(null, building?.id ?? null)}
      submit={building ? "Enregistrer" : "Ajouter l’immeuble"}
    >
      <Field label="Nom de l’immeuble" name="name" maxLength={200} defaultValue={building?.name} />
      <Field
        label="Adresse"
        hint="Facultatif."
        name="address"
        maxLength={500}
        autoComplete="off"
        defaultValue={building?.address}
      />
    </Form>
  );
}
