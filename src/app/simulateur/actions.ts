"use server";

import { createSmsDeps } from "@/lib/sms";
import { handleInboundSms, processPendingWork } from "@/lib/sms/inbound";
import { toE164 } from "@/lib/sms/phone";

type Resultat = { reponse: string | null } | { erreur: string };

export async function envoyerSms(
  locataire: string,
  proprietaire: string,
  texte: string,
  photo?: File,
): Promise<Resultat> {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.SMS_MODE !== "simulation"
  ) {
    return { erreur: "Le simulateur est désactivé. Vérifie SMS_MODE." };
  }

  const from = toE164(locataire);
  const to = toE164(proprietaire);
  if (!from || !to) {
    return { erreur: "Un des numéros n'est pas valide." };
  }

  const messageSid = `SIM${crypto.randomUUID()}`;
  const urlPhoto = `simulateur:${messageSid}`;

  try {
    const deps = createSmsDeps({
      media: {
        async fetch(url) {
          if (!photo || url !== urlPhoto) {
            throw new Error("Cette photo n'est plus disponible.");
          }
          return {
            data: new Uint8Array(await photo.arrayBuffer()),
            contentType: photo.type,
          };
        },
      },
    });

    const { reply } = await handleInboundSms(
      {
        messageSid,
        from,
        to,
        body: texte,
        media: photo ? [{ url: urlPhoto, contentType: photo.type }] : [],
      },
      deps,
    );
    await processPendingWork(deps);

    return { reponse: reply };
  } catch (error) {
    console.error("Simulateur SMS :", error);
    return { erreur: "L'envoi a échoué. Regarde le terminal pour l'erreur." };
  }
}