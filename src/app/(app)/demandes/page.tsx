import type { Metadata } from "next";
import NextForm from "next/form";
import Link from "next/link";
import { REQUEST_SUMMARY, RequestCard } from "@/components/request-card";
import { EmptyState, PageBody, PageHeader, fieldStyle, secondaryButton, textLink } from "@/components/ui";
import { STATUSES, isStatus } from "@/lib/labels";
import { fetchAll, requireOwnerId, unwrap } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Demandes" };

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

export default async function RequestsPage({ searchParams }: PageProps<"/demandes">) {
  await requireOwnerId();
  const params = await searchParams;
  const status = isStatus(params.statut) ? params.statut : "";
  const place = one(params.lieu);
  const [placeKind, placeId] = place.split(":");
  const urgency = one(params.urgence);

  const supabase = await createClient();
  const [buildings, requests] = await Promise.all([
    supabase.from("buildings").select("id, name, units(id, label)").order("name").order("label", { referencedTable: "units" }),
    fetchAll((from, to) => {
      let query = supabase.from("requests").select(REQUEST_SUMMARY);
      query = status ? query.eq("status", status) : query.neq("status", "regle");
      if (urgency === "urgente" || urgency === "normale") query = query.eq("urgency", urgency);
      if (isUuid(placeId ?? "")) {
        query = query.eq(placeKind === "logement" ? "unit_id" : "units.building_id", placeId);
      }
      // Une urgence réglée ne passe pas devant : le tri par urgence vise le travail à faire.
      if (status !== "regle") query = query.order("urgency", { ascending: false });
      return query.order("created_at", { ascending: false }).order("id").range(from, to);
    }),
  ]);

  const filtered = Boolean(place || urgency);
  const href = (value: string) => ({
    query: { ...(value && { statut: value }), ...(place && { lieu: place }), ...(urgency && { urgence: urgency }) },
    pathname: "/demandes",
  });

  return (
    <>
      <PageHeader title="Demandes" />
      <PageBody>
        <nav aria-label="Filtrer par statut" className="grid grid-cols-2 gap-1.5 min-[360px]:grid-cols-4 md:max-w-xl">
          {[["", "Ouvertes"], ...Object.entries(STATUSES)].map(([value, label]) => (
            <Link
              key={value}
              href={href(value)}
              aria-current={value === status ? "page" : undefined}
              className={`flex min-h-12 items-center justify-center rounded-lg font-semibold ${value === status ? "bg-primary text-white" : "bg-primary-soft"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <NextForm action="/demandes" className="grid grid-cols-2 items-end gap-3 md:grid-cols-[2fr_1fr_auto]">
          {status && <input type="hidden" name="statut" value={status} />}
          <label className="col-span-2 flex flex-col gap-1.5 font-semibold md:col-span-1">
            Immeuble ou logement
            <select key={place} name="lieu" defaultValue={place} className={fieldStyle}>
              <option value="">Tous</option>
              {unwrap(buildings).map((building) => (
                <optgroup key={building.id} label={building.name}>
                  <option value={`immeuble:${building.id}`}>{building.name}, tout l’immeuble</option>
                  {building.units.map((unit) => (
                    <option key={unit.id} value={`logement:${unit.id}`}>
                      {building.name}, logement {unit.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">
            Urgence
            <select key={urgency} name="urgence" defaultValue={urgency} className={fieldStyle}>
              <option value="">Toutes</option>
              <option value="urgente">Urgentes</option>
              <option value="normale">Non urgentes</option>
            </select>
          </label>
          <button type="submit" className={secondaryButton}>
            Filtrer
          </button>
        </NextForm>
        <p role="status" className="text-muted">
          {requests.length === 0 ? "Aucune demande" : requests.length === 1 ? "1 demande" : `${requests.length} demandes`}
        </p>
        {requests.length === 0 ? (
          <EmptyState title={filtered || status ? "Rien ne correspond à ces filtres" : "Aucune demande ouverte"}>
            {filtered || status ? (
              <Link href="/demandes" className={textLink}>
                Voir toutes les demandes ouvertes
              </Link>
            ) : (
              <p>Une demande apparaît ici dès qu’un locataire vous écrit par SMS.</p>
            )}
          </EmptyState>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {requests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
