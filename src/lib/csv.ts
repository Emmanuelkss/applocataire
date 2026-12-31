import { toDecimal } from "./format";
import { categoryLabel } from "./labels";

export type ExpenseRow = {
  spent_on: string;
  amount_cents: number;
  category: string;
  vendor: string;
  description: string;
  building: string;
  unit: string;
  request: string;
};

const HEADER = [
  "Date",
  "Immeuble",
  "Logement",
  "Catégorie",
  "Montant ($)",
  "Fournisseur",
  "Description",
  "Réparation",
];

/**
 * Un tableur exécute une cellule qui commence par =, +, - ou @. Le titre d'une
 * réparation vient du SMS d'un locataire, donc on neutralise ces cellules.
 */
function cell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV lisible par Excel en français : point-virgule, virgule décimale et BOM UTF-8. */
export function expensesToCsv(rows: ExpenseRow[]): string {
  const lines = rows.map((row) => [
    row.spent_on,
    row.building,
    row.unit,
    categoryLabel(row.category),
    toDecimal(row.amount_cents),
    row.vendor,
    row.description,
    row.request,
  ]);
  return "\ufeff" + [HEADER, ...lines].map((line) => line.map(cell).join(";")).join("\r\n") + "\r\n";
}
