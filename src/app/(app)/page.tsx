import Link from "next/link";
import { Icon } from "@/components/icons";
import { REQUEST_SUMMARY, RequestCard } from "@/components/request-card";
import { EmptyState, Notice, PageBody, PageHeader, primaryButton, textLink } from "@/components/ui";
import { formatMoney, today } from "@/lib/format";
import { fetchAll, requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

const RECENT = 5;

export default async function DashboardPage() {
  const ownerId = await requireOwnerId();
  const supabase = await createClient();
  const year = today().slice(0, 4);

  const [open, receipts, unclassified, buildings, owner] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("requests")
        .select(REQUEST_SUMMARY)
        .neq("status", "regle")
        .order("urgency", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("receipts")
        .select("amount_cents")
        .gte("spent_on", `${year}-01-01`)
        .lte("spent_on", `${year}-12-31`)
        .order("id")
        .range(from, to),
    ),
    supabase.from("unclassified_messages").select("id, urgency").eq("status", "a_classer"),
    supabase.from("buildings").select("id").limit(1),
    supabase.from("owners").select("sms_number").eq("id", ownerId).single(),
  ]);
  const toSort = unwrap(unclassified);
  const urgent = open.filter((request) => request.urgency === "urgente");
  const others = open.filter((request) => request.urgency !== "urgente");
  const spent = receipts.reduce((total, receipt) => total + receipt.amount_cents, 0);
  const urgentToSort = toSort.some((message) => message.urgency === "urgente");

  return (
    <>
      <PageHeader
        title={
          urgent.length === 0
            ? "Aucune urgence"
            : urgent.length === 1
              ? "1 urgence à traiter"
              : `${urgent.length} urgences à traiter`
        }
      >
        <div className="flex items-center justify-between gap-3">
          <p>{open.length === 1 ? "1 demande ouverte" : `${open.length} demandes ouvertes`}</p>
          <Link href="/compte" className="inline-flex min-h-11 items-center gap-1 font-semibold hover:underline md:hidden">
            <Icon name="user" />
            Compte
          </Link>
        </div>
      </PageHeader>
      <PageBody>
        {!unwrap(owner).sms_number && (
          <Notice icon="phone">
            Aucun numéro SMS n’est encore attribué à votre compte. Vos locataires ne peuvent pas vous
            écrire tant que l’administrateur ne l’a pas fait.
          </Notice>
        )}
        {unwrap(buildings).length === 0 && (
          <EmptyState title="Commencez par ajouter un immeuble">
            <p>Ajoutez ensuite ses logements et ses locataires. Leurs SMS arriveront ici.</p>
            <Link href="/immeubles/nouveau" className={primaryButton}>
              <Icon name="plus" />
              Ajouter un immeuble
            </Link>
          </EmptyState>
        )}

        {urgent.length > 0 && (
          <section aria-label="Urgences" className="grid gap-3 lg:grid-cols-2">
            {urgent.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </section>
        )}

        {toSort.length > 0 && (
          <Link
            href="/a-classer"
            className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-2 font-bold ${urgentToSort ? "border-urgent text-urgent" : "border-primary text-primary"}`}
          >
            <Icon name={urgentToSort ? "warning" : "phone"} className="size-6" />
            <span className="flex-1">
              {toSort.length === 1 ? "1 message à classer" : `${toSort.length} messages à classer`}
              {urgentToSort && ", dont une urgence"}
            </span>
            <Icon name="next" className="size-6" />
          </Link>
        )}

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Demandes récentes</h2>
            <Link href="/demandes" className={textLink}>
              Tout voir
            </Link>
          </div>
          {others.length === 0 ? (
            <p>{urgent.length > 0 ? "Aucune autre demande ouverte." : "Aucune demande ouverte."}</p>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {others.slice(0, RECENT).map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          )}
        </section>

        <Link
          href="/recus"
          className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 border-t border-line pt-3 hover:underline"
        >
          <span>Dépenses en {year}</span>
          <span className="text-2xl font-extrabold">{formatMoney(spent)}</span>
        </Link>
      </PageBody>
    </>
  );
}
