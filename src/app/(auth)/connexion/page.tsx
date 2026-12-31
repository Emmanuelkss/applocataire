import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signIn } from "@/app/actions/auth";
import { Field, Form } from "@/components/form";
import { Notice, PageBody, PageHeader, secondaryButton } from "@/components/ui";
import { PasswordField } from "../password-field";

export const metadata: Metadata = { title: "Connexion" };

async function InvalidLink({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  if ((await searchParams).lien !== "invalide") return null;
  return (
    <Notice tone="alert">
      Ce lien n’est plus valide. Si votre compte est déjà activé, connectez-vous ci-dessous.
    </Notice>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <>
      <PageHeader title="Bonjour">
        <p className="text-lg">Connectez-vous pour suivre vos logements.</p>
      </PageHeader>
      <PageBody>
        <Suspense>
          <InvalidLink searchParams={searchParams} />
        </Suspense>
        <Form action={signIn} submit="Se connecter">
          <Field label="Adresse courriel" name="email" type="email" autoComplete="email" />
          <PasswordField autoComplete="current-password" />
        </Form>
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <p>Première visite ?</p>
          <Link href="/inscription" className={secondaryButton}>
            Créer un compte
          </Link>
        </div>
        <p className="text-muted">
          Vous êtes locataire ? Pas besoin de compte : envoyez un SMS au numéro donné par votre
          propriétaire.
        </p>
      </PageBody>
    </>
  );
}
