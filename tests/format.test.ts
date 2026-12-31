import { describe, expect, it } from "vitest";
import { expensesToCsv } from "../src/lib/csv";
import { formatPhone, isDay, parseAmount, toDecimal } from "../src/lib/format";

describe("montants", () => {
  it.each([
    ["94", 9400],
    ["94,5", 9450],
    ["94.50", 9450],
    ["1 284,50 $", 128450],
    ["1\u00a0284,50", 128450],
    ["0,29", 29],
  ])("lit « %s »", (input, cents) => expect(parseAmount(input)).toBe(cents));

  it.each(["", "0", "-5", "abc", "1,234", "1,2,3", "12345678"])("refuse « %s »", (input) =>
    expect(parseAmount(input)).toBeNull(),
  );

  it("écrit une virgule décimale", () => expect(toDecimal(9405)).toBe("94,05"));
});

it("refuse une date impossible", () => {
  expect(isDay("2026-02-28")).toBe(true);
  expect(isDay("2026-02-30")).toBe(false);
  expect(isDay("28/02/2026")).toBe(false);
});

it("affiche un numéro nord-américain", () => {
  expect(formatPhone("+15145550101")).toBe("514 555-0101");
  expect(formatPhone("+33612345678")).toBe("+33612345678");
});

it("produit un CSV pour Excel et neutralise les formules", () => {
  const csv = expensesToCsv([
    {
      spent_on: "2026-12-30",
      amount_cents: 128450,
      category: "plomberie",
      vendor: "",
      description: 'Tuyau "cuisine"; évier',
      building: "Les Érables",
      unit: "3",
      request: "=HYPERLINK(1)",
    },
  ]);
  expect(csv.startsWith("\ufeffDate;Immeuble;")).toBe(true);
  expect(csv.split("\r\n")[1]).toBe(
    "2026-12-30;Les Érables;3;Plomberie;1284,50;;\"Tuyau \"\"cuisine\"\"; évier\";'=HYPERLINK(1)",
  );
});
