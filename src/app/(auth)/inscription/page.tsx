import type { Metadata } from "next";
import { signUp } from "@/app/actions/auth";
import { Field, Form } from "@/components/form";
import { PageBody, PageHeader } from "@/components/ui";
import { PasswordField } from "../password-field";

export const metadata: Metadata = { title: "Créer un compte" };

export default function SignUpPage() {
  return (
    <>
      <PageHeader title="Créer un compte" back={{ href: "/connexion", label: "Connexion" }}>
        <p className="text-lg">Pour les propriétaires de 2 à 20 logements.</p>
      </PageHeader>
      <PageBody>
        <Form action={signUp} submit="Créer mon compte">
          <Field label="Votre nom" name="full_name" autoComplete="name" />
          <Field label="Adresse courriel" name="email" type="email" autoComplete="email" />
          <PasswordField hint="Au moins 8 caractères." autoComplete="new-password" />
        </Form>
      </PageBody>
    </>
  );
}
