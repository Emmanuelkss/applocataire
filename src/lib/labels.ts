import { formatMoney } from "./format";

export const STATUSES = { nouveau: "Nouveau", en_cours: "En cours", regle: "Réglé" } as const;
export type RequestStatus = keyof typeof STATUSES;
export const isStatus = (value: unknown): value is RequestStatus =>
  typeof value === "string" && Object.hasOwn(STATUSES, value);

export const CATEGORIES = {
  plomberie: "Plomberie",
  electricite: "Électricité",
  chauffage: "Chauffage",
  electromenager: "Électroménager",
  peinture: "Peinture",
  serrurerie: "Serrurerie",
  entretien: "Entretien",
  autre: "Autre",
} as const;
export const isCategory = (value: string) => Object.hasOwn(CATEGORIES, value);
export const categoryLabel = (value: string) =>
  isCategory(value) ? CATEGORIES[value as keyof typeof CATEGORIES] : value;

/** Ligne de l'historique d'une demande. */
export function eventLabel(event: { kind: string; new_value: string | null }): string {
  switch (event.kind) {
    case "creation":
      return "Demande reçue par SMS";
    case "statut":
      return `Statut changé : ${isStatus(event.new_value) ? STATUSES[event.new_value] : event.new_value}`;
    case "urgence":
      return event.new_value === "urgente" ? "Marquée urgente" : "N’est plus urgente";
    case "recu":
      return `Reçu ajouté : ${formatMoney(Number(event.new_value))}`;
    default:
      return event.kind;
  }
}
