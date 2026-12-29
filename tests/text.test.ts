import { describe, expect, it } from "vitest";
import { toE164 } from "../src/lib/sms/phone";
import { isEmergency, parseChoice, parseKeyword } from "../src/lib/sms/text";

describe("mots-clés", () => {
  it.each(["STOP", " stop. ", "Unsubscribe"])("%s : désinscription gérée par Twilio", (body) => {
    expect(parseKeyword(body)).toEqual({ kind: "opt_out", handledByTwilio: true });
  });
  it.each(["ARRET", "arrêt", "Arrêt!"])("%s : désinscription gérée par l'application", (body) => {
    expect(parseKeyword(body)).toEqual({ kind: "opt_out", handledByTwilio: false });
  });
  it("un mot-clé dans une phrase reste un message", () => {
    expect(parseKeyword("Le lavabo n'arrête pas, stop").kind).toBe("message");
  });
});

describe("urgence", () => {
  it.each(["Il y a le FEU!", "Ça sent le gaz", "C'est dangereux", "de la fumée partout", "smell of gas"])(
    "%s",
    (body) => expect(isEmergency(body)).toBe(true),
  );
  it.each(["Le robinet coule", "Porte brisée depuis le couvre-feu", "feuille coincée dans le drain"])(
    "pas d'urgence : %s",
    (body) => expect(isEmergency(body)).toBe(false),
  );
});

it("lit les réponses à la question", () => {
  expect(["0", "2.", "Nouveau problème", "existant", "12", "le 2e robinet"].map(parseChoice)).toEqual([
    0, 2, 0, -1, null, null,
  ]);
});

it("convertit les numéros en E.164", () => {
  expect(["(514) 555-0123", "1 514 555 0123", "+33612345678", "555-0123", "abc"].map(toE164)).toEqual([
    "+15145550123",
    "+15145550123",
    "+33612345678",
    null,
    null,
  ]);
});
