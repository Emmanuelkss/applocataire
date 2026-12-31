"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireOwnerId } from "@/lib/owner";
import { toE164 } from "@/lib/sms/phone";
import { createClient } from "@/lib/supabase/server";
import { refreshAll, text, writeError } from "./result";

const PASSWORD_MIN = 8;

function authError(code: string | undefined): ActionState {
  switch (code) {
    case "invalid_credentials":
      return { error: "Le courriel ou le mot de passe est incorrect." };
    case "email_not_confirmed":
      return { error: "Confirmez d’abord votre adresse avec le lien reçu par courriel." };
    case "user_already_exists":
    case "email_exists":
      return { error: "Un compte existe déjà avec ce courriel. Connectez-vous.", field: "email" };
    case "weak_password":
      return { error: "Choisissez un mot de passe plus long ou plus varié.", field: "password" };
    case "email_address_invalid":
      return { error: "Cette adresse courriel n’est pas acceptée.", field: "email" };
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return { error: "Trop de tentatives. Attendez quelques minutes, puis réessayez." };
    default:
      console.error("Supabase Auth :", code);
      return { error: "Le service de connexion ne répond pas. Réessayez dans un instant." };
  }
}

function readCredentials(data: FormData) {
  const email = text(data, "email");
  const password = String(data.get("password") ?? "");
  const invalid: ActionState = !/^\S+@\S+\.\S+$/.test(email)
    ? { error: "Écrivez une adresse complète, comme nom@exemple.com.", field: "email" }
    : undefined;
  return { email, password, invalid };
}

export async function signIn(data: FormData): Promise<ActionState> {
  const { email, password, invalid } = readCredentials(data);
  if (invalid) return invalid;
  if (!password) return { error: "Écrivez votre mot de passe.", field: "password" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return authError(error.code);
  refreshAll();
  redirect("/");
}

export async function signUp(data: FormData): Promise<ActionState> {
  const fullName = text(data, "full_name");
  if (!fullName || fullName.length > 200) return { error: "Écrivez votre nom.", field: "full_name" };
  const { email, password, invalid } = readCredentials(data);
  if (invalid) return invalid;
  if (password.length < PASSWORD_MIN) {
    return { error: `Le mot de passe doit avoir au moins ${PASSWORD_MIN} caractères.`, field: "password" };
  }

  const supabase = await createClient();
  const { data: result, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: process.env.APP_BASE_URL
        ? new URL("/auth/confirmation", process.env.APP_BASE_URL).toString()
        : undefined,
    },
  });
  if (error) return authError(error.code);
  if (!result.session) {
    return { success: `Ouvrez le lien envoyé à ${email} pour activer votre compte.` };
  }
  refreshAll();
  redirect("/");
}

export async function signOut(): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) return authError(error.code);
}

export async function saveProfile(data: FormData): Promise<ActionState> {
  const ownerId = await requireOwnerId();
  const fullName = text(data, "full_name");
  if (!fullName || fullName.length > 200) return { error: "Écrivez votre nom.", field: "full_name" };
  const phoneInput = text(data, "notification_phone");
  const phone = phoneInput ? toE164(phoneInput) : null;
  if (phoneInput && !phone) {
    return { error: "Écrivez un numéro complet, comme 514 555-0101.", field: "notification_phone" };
  }

  const supabase = await createClient();
  const failure = writeError(
    await supabase
      .from("owners")
      .update({ full_name: fullName, notification_phone: phone })
      .eq("id", ownerId)
      .select("id")
      .maybeSingle(),
  );
  if (failure) return failure;
  refreshAll();
  return { success: "Profil enregistré." };
}
