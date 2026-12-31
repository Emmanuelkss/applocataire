import type { Metadata } from "next";
import NextForm from "next/form";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageBody, PageHeader, fieldStyle, primaryButton, secondaryButton } from "@/components/ui";
import { readExpenseFilters, readExpenses } from "@/lib/expenses";
import { formatDay, formatMoney, today } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import { requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reçus" };

export default async function ReceiptsPage({ searchParams }: PageProps<"/recus">) {
  await requireOwnerId();
  const params = await searchParams;
  const { year, buildingId } = readExpenseFilters(params.annee, params.immeuble);

  const supabase = await createClient();
  const [receipts, buildings, oldest] = await Promise.all([
    readExpenses(supabase, { year, buildingId }),
    supabase.from("buildings").select("id, name").order("name"),
    supabase.from("receipts").select("spent_on").order("spent_on").limit(1),
  ]);
  const currentYear = Number(today().slice(0, 4));
  const firstYear = Math.min(currentYear, year, Number(unwrap(oldest)[0]?.spent_on.slice(0, 4) ?? currentYear));
  const lastYear = Math.max(currentYear, year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => lastYear - index);
  const total = receipts.reduce((sum, receipt) => sum + receipt.amount_cents, 0);
  const query = new URLSearchParams({ annee: String(year), ...(buildingId && { immeuble: buildingId }) });

  return (
    <>
      <PageHeader title="Reçus" />
      <PageBody>
        <Link href="/recus/nouveau" className={`${primaryButton} md:self-start`}>
          <Icon name="plus" />
          Ajouter un reçu
        </Link>
        <NextForm action="/recus" className="grid grid-cols-[1fr_2fr] items-end gap-3 md:grid-cols-[1fr_2fr_auto]">
          <label className="flex flex-col gap-1.5 font-semibold">
            Année
            <select key={year} name="annee" defaultValue={year} className={fieldStyle}>
              {years.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 font-semibold">
            Immeuble
            <select key={buildingId} name="immeuble" defaultValue={buildingId ?? ""} className={fieldStyle}>
              <option value="">Tous</option>
              {unwrap(buildings).map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={`${secondaryButton} col-span-2 md:col-span-1`}>
            Filtrer
          </button>
        </NextForm>
        <p role="status" className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span>Total des dépenses en {year}</span>
          <strong className="text-3xl font-extrabold">{formatMoney(total)}</strong>
        </p>
        {receipts.length === 0 ? (
          <EmptyState title="Aucun reçu pour ce choix">
            <p>Vous pouvez aussi joindre un reçu directement depuis une demande.</p>
          </EmptyState>
        ) : (
          <>
            <a href={`/recus/export?${query}`} download className={`${secondaryButton} md:self-start`}>
              <Icon name="download" />
              Télécharger pour Excel (CSV)
            </a>
            <ul>
              {receipts.map((receipt) => (
                <li key={receipt.id} className="border-t border-line">
                  <Link href={`/recus/${receipt.id}`} className="flex items-start gap-3 py-3 hover:bg-primary-soft">
                    <Icon name="receipt" className="mt-0.5 size-7 text-primary" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex justify-between gap-3 text-lg font-bold">
                        <span className="wrap-anywhere">
                          {receipt.request || receipt.description || categoryLabel(receipt.category)}
                        </span>
                        <span className="whitespace-nowrap">{formatMoney(receipt.amount_cents)}</span>
                      </span>
                      <span>
                        {categoryLabel(receipt.category)}, {formatDay(receipt.spent_on)}
                      </span>
                      <span className="text-muted wrap-anywhere">
                        {receipt.building}
                        {receipt.unit && `, logement ${receipt.unit}`}
                        {!receipt.hasFile && ", sans photo"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </PageBody>
    </>
  );
}
