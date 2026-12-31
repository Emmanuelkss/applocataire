"use client";

import { signOut } from "@/app/actions/auth";
import { Form } from "@/components/form";

/**
 * Next.js garde en mémoire les pages déjà visitées. Recharger toute la page
 * empêche la personne suivante de revoir les données du compte.
 */
export function SignOutForm() {
  async function leave() {
    const result = await signOut();
    if (!result?.error) window.location.replace("/connexion");
    return result;
  }
  return (
    <Form action={leave} submit="Se déconnecter" secondary>
      {null}
    </Form>
  );
}
