"use client";

import { useState, type SubmitEvent } from "react";
import { toE164 } from "@/lib/sms/phone";
import { envoyerSms } from "./actions";
import { reduirePhoto } from "./reduire-photo";
import ChampPhoto from "./champ-photo";
import { numeroProprietaire, scenarios, type Scenario } from "./scenarios";

const styleChamp =
  "rounded-lg border border-foreground/30 bg-background px-3 py-2 text-base [&:user-invalid]:border-red-500";

type Message = {
  fil: string;
  auteur: "locataire" | "systeme";
  texte: string;
  photo?: string;
};

/** Une conversation par paire de numéros, peu importe comment ils sont écrits. */
const filDe = (locataire: string, proprietaire: string) =>
  `${toE164(locataire) ?? locataire}>${toE164(proprietaire) ?? proprietaire}`;

const aucuneReponse = "(Aucune réponse envoyée)";

export default function Conversation() {
  const [locataire, setLocataire] = useState("");
  const [proprietaire, setProprietaire] = useState("");
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [enCours, setEnCours] = useState(false);

  const filAffiche = filDe(locataire, proprietaire);

  function choisirScenario(scenario: Scenario) {
    setLocataire(scenario.locataire);
    setProprietaire(numeroProprietaire);
    setTexte(scenario.texte);
    setErreur("");
  }

    async function envoyer(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCours) return;

    if (texte.trim() === "") {
      setErreur("Écris un message avant d'envoyer.");
      return;
    }

    const fichier = new FormData(event.currentTarget).get("photo");
    const choisie =
      fichier instanceof File && fichier.size > 0 ? fichier : undefined;

    setErreur("");
    setEnCours(true);
    try {
      let reduite: File | undefined;
      if (choisie) {
        try {
          reduite = await reduirePhoto(choisie);
        } catch {
          setErreur("Cette photo ne peut pas être lue. Essaie un JPG ou un PNG.");
          return;
        }
      }

      const resultat = await envoyerSms(
        locataire,
        proprietaire,
        texte.trim(),
        reduite,
      );
      if ("erreur" in resultat) {
        setErreur(resultat.erreur);
        return;
      }

      const photo = reduite ? URL.createObjectURL(reduite) : undefined;

      setMessages([
        ...messages,
        { fil: filAffiche, auteur: "locataire", texte: texte.trim(), photo },
        { fil: filAffiche, auteur: "systeme", texte: resultat.reponse ?? aucuneReponse },
      ]);
      setTexte("");
    } catch {
      setErreur("L'application ne répond pas. Vérifie le terminal.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {scenarios.map((scenarios) => (
          <button
            key={scenarios.nom}
            type="button"
            onClick={() => choisirScenario(scenarios)}
            className="cursor-pointer rounded-full border border-foreground/30 px-3 py-1 text-sm hover:bg-foreground/10"
          >
            {scenarios.nom}
          </button>
        ))}
      </div>

      <form
        onSubmit={envoyer}
        className="flex flex-col gap-5 rounded-2xl border border-foreground/15 bg-foreground/5 p-6 shadow-lg"
      >
        <label className="flex flex-col gap-1">
          Numéro du locataire
          <input
            type="tel"
            name="expediteur"
            value={locataire}
            onChange={(event) => setLocataire(event.target.value)}
            placeholder="+15145550101"
            required
            pattern="(\+1[ \-]?)?[0-9]([ \-]?[0-9]){9}|\+[2-9]([ \-]?[0-9]){7,14}"
            title="Écris + et l'indicatif du pays, par exemple +1 514-555-0101 ou +33 6 12 34 56 78"
            className={styleChamp}
          />
        </label>

        <label className="flex flex-col gap-1">
          Numéro du propriétaire
          <input
            type="tel"
            name="proprietaire"
            value={proprietaire}
            onChange={(event) => setProprietaire(event.target.value)}
            placeholder="+15145550100"
            required
            pattern="(\+1[ \-]?)?[0-9]([ \-]?[0-9]){9}|\+[2-9]([ \-]?[0-9]){7,14}"
            title="Écris + et l'indicatif du pays, par exemple +1 514-555-0101 ou +33 6 12 34 56 78"
            className={styleChamp}
          />
        </label>

        <label className="flex flex-col gap-1">
          Message
          <textarea
            name="message"
            rows={4}
            placeholder="Bonjour, le robinet de la cuisine coule."
            value={texte}
            onChange={(event) => setTexte(event.target.value)}
            className={styleChamp}
          />
        </label>

        {erreur && (
          <p role="alert" className="text-sm text-red-500">
            {erreur}
          </p>
        )}

        <ChampPhoto key={messages.length} className={styleChamp} />

        <button
          type="submit"
          disabled={enCours}
          className="cursor-pointer rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:cursor-wait disabled:opacity-50"
        >
          {enCours ? "Envoi…" : "Envoyer"}
        </button>
      </form>

      <section aria-label="Conversation" className="flex flex-col gap-3">
        {messages.filter(({ fil }) => fil === filAffiche).map((message, index) => (
          <p
            key={index}
            className={`max-w-[80%] whitespace-pre-wrap wrap-break-word rounded-2xl px-4 py-2 ${
              message.auteur === "locataire"
                ? "self-end bg-foreground text-background"
                : "self-start border border-foreground/15 bg-foreground/10"
            }`}
          >
            {message.photo && (
              <span
                role="img"
                aria-label="Photo envoyée"
                className="mb-2 block h-40 w-56 max-w-full rounded-lg bg-cover bg-center"
                style={{ backgroundImage: `url("${message.photo}")` }}
              />
            )}

            {message.texte}
          </p>
        ))}
      </section>
    </>
  );
}
