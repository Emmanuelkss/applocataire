"use server";

import { createSmsDeps } from "@/lib/sms";
import { handleInboundSms, processPendingWork } from "@/lib/sms/inbound";
import { toE164 } from "@/lib/sms/phone";

type Resultat = { reponse: string | null } | { erreur: string };

export async function envoyerSms(
  locataire: string,
  proprietaire: string,
  texte: string,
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

  try {
    const deps = createSmsDeps({
      media: {
        async fetch() {
          throw new Error("Les photos ne sont pas encore branchées.");
        },
      },
    });

    const { reply } = await handleInboundSms(
      {
        messageSid: `SIM${crypto.randomUUID()}`,
        from,
        to,
        body: texte,
        media: [],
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
