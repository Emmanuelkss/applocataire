const LOCALE = "fr-CA";
export const TIME_ZONE = "America/Toronto";
/** Devise de l'application. Les montants en base sont en cents, sans devise. */
const CURRENCY = "CAD";

const money = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });
const day = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long", timeZone: "UTC" });
const date = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long", timeZone: TIME_ZONE });
const dateTime = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: TIME_ZONE,
});

export const formatMoney = (cents: number) => money.format(cents / 100);
export const formatDate = (timestamp: string) => date.format(new Date(timestamp));
export const formatDateTime = (timestamp: string) => dateTime.format(new Date(timestamp));
/** Date sans heure, au format AAAA-MM-JJ. */
export const formatDay = (value: string) => day.format(new Date(`${value}T00:00:00Z`));

/** Date du jour à Montréal, au format AAAA-MM-JJ. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** « 1 284,50 $ » → 128450. Retourne null si la saisie n'est pas un montant positif. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[\s\u00a0\u202f$]/g, "").replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return cents > 0 ? cents : null;
}

/** Montant en cents pour un champ de saisie ou un tableur : 128450 → « 1284,50 ». */
export const toDecimal = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** +15145550101 → « 514 555-0101 ». Les autres numéros restent au format E.164. */
export function formatPhone(phone: string): string {
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return match ? `${match[1]} ${match[2]}-${match[3]}` : phone;
}
