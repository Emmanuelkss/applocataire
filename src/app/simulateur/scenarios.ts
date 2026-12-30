export const numeroProprietaire = "+1 514-555-0100";

export const scenarios = [
  {
    nom: "Fuite d'eau",
    locataire: "+1 514-555-0101",
    texte: "Bonjour, le robinet de la cuisine coule.",
  },
  {
    nom: "Urgence",
    locataire: "+1 514-555-0101",
    texte: "Ça sent le gaz dans mon logement!",
  },
  {
    nom: "Numéro inconnu",
    locataire: "+1 514-555-0199",
    texte: "Bonjour, mon chauffage ne fonctionne plus.",
  },
  {
    nom: "STOP",
    locataire: "+1 514-555-0101",
    texte: "STOP",
  },
];

export type Scenario = (typeof scenarios)[number];