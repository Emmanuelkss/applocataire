import { notFound } from "next/navigation";
import ChampPhoto from "./champ-photo";

const styleChamp =
  "rounded-lg border border-foreground/30 bg-background px-3 py-2 text-base [&:user-invalid]:border-red-500";

export default function SimulateurPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Simulateur SMS</h1>
      <p className="text-sm opacity-70">
        Outil de développement. Aucun SMS n&apos;est envoyé.
      </p>

      <form className="flex flex-col gap-5 rounded-2xl border border-foreground/15 bg-foreground/5 p-6 shadow-lg">
        <label className="flex flex-col gap-1">
          Numéro du locataire
          < input
            type="tel"
            name="expediteur"
            placeholder="+15145550101"
            required
            pattern="\+1[0-9]{10}"
            title="Écris +1 suivi de 10 chiffres, par exemple +15145550101"
            className={styleChamp}
          />
        </label>

        <label className="flex flex-col gap-1">
          Numéro du propriétaire
          < input
            type="tel"
            name="proprietaire"
            placeholder="+15145550100"
            required
            pattern="\+1[0-9]{10}"
            title="Écris +1 suivi de 10 chiffres, par exemple +15145550101"
            className={styleChamp}
          />
        </label>

        <label className="flex flex-col gap-1">
          Message
          <textarea
            name="message"
            rows={4}
            placeholder="Bonjour, le robinet de la cuisine coule."
            className={styleChamp}
          />
        </label>

        <ChampPhoto className={styleChamp} />

        <button
          type="submit"
          disabled
          className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50"
        >
          Envoyer (bientôt disponible)
        </button>
      </form>
    </main>
  );
}