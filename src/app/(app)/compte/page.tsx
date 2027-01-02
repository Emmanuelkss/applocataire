import type { Metadata } from "next";
import { saveProfile } from "@/app/actions/auth";
import { Field, Form } from "@/components/form";
import { PageBody, PageHeader } from "@/components/ui";
import { formatPhone } from "@/lib/format";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { SignOutForm } from "./sign-out-form";

export const metadata: Metadata = { title: "Compte" };

export default async function AccountPage() {
  const ownerId = await requireOwnerId();
  const supabase = await createClient();
  const owner = unwrap(
    await supabase.from("owners").select("full_name, notification_phone, sms_number").eq("id", ownerId).single(),
  );

  return (
    <>
      <PageHeader title="Compte" back={{ href: "/", label: "Accueil" }} />
      <PageBody narrow>
        <div className="flex flex-col gap-1 rounded-2xl bg-primary-soft p-4">
          <h2 className="font-semibold">Numéro à donner à vos locataires</h2>
          {owner.sms_number ? (
            <p className="text-2xl font-extrabold">{formatPhone(owner.sms_number)}</p>
          ) : (
            <p>Aucun numéro n’est encore attribué. L’administrateur doit le faire.</p>
          )}
        </div>
        <Form action={saveProfile} submit="Enregistrer">
          <Field label="Votre nom" name="full_name" maxLength={200} autoComplete="name" defaultValue={owner.full_name} />
          <Field
            label="Votre cellulaire"
            hint="Facultatif. Il reçoit un SMS à chaque nouvelle demande."
            name="notification_phone"
            type="tel"
            autoComplete="tel"
            placeholder="514 555-0101"
            defaultValue={owner.notification_phone ? formatPhone(owner.notification_phone) : ""}
          />
        </Form>
        <div className="border-t border-line pt-5">
          <SignOutForm />
        </div>
      </PageBody>
    </>
  );
}
