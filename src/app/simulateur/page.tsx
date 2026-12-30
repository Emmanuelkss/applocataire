import { notFound } from "next/navigation";

const styleChamp =
  "rounded-lg border border-foreground/30 bg-background px-3 py-2 text-base";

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

      <form className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Numéro de l’expéditeur
          < input
            type="tel"
            name="expediteur"
            placeholder="+15145550101"
            required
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

        <label className="flex flex-col gap-1">
          Photo (facultative)
          < input
            type="file"
            name="photo"
            accept="image/*"
            className={styleChamp}
          />
        </label>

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