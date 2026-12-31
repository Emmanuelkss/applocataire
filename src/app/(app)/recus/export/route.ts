import type { NextRequest } from "next/server";
import { expensesToCsv } from "@/lib/csv";
import { readExpenseFilters, readExpenses } from "@/lib/expenses";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

/** Export CSV des dépenses d'une année : /recus/export?annee=2026&immeuble={id}. */
export async function GET(request: NextRequest) {
  await requireOwnerId();
  const { searchParams } = request.nextUrl;
  const filters = readExpenseFilters(searchParams.get("annee"), searchParams.get("immeuble"));
  const csv = expensesToCsv(await readExpenses(await createClient(), filters));
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="depenses-${filters.year}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
