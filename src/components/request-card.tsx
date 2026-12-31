import Link from "next/link";
import { formatDate } from "@/lib/format";
import { Icon } from "./icons";
import { StatusBadge, UrgentBadge } from "./ui";

export type RequestSummary = {
  id: string;
  title: string;
  status: string;
  urgency: string;
  created_at: string;
  tenants: { full_name: string };
  units: { label: string; buildings: { name: string } };
};

export const REQUEST_SUMMARY =
  "id, title, status, urgency, created_at, tenants(full_name), units!inner(label, buildings(name))" as const;

export function RequestCard({ request }: { request: RequestSummary }) {
  const urgent = request.urgency === "urgente" && request.status !== "regle";
  return (
    <Link
      href={`/demandes/${request.id}`}
      className={`flex items-center gap-2 rounded-2xl p-4 ${urgent ? "border border-urgent-soft bg-urgent-soft hover:border-urgent" : "border border-line hover:border-primary"}`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap gap-1.5">
          {urgent && <UrgentBadge />}
          <StatusBadge status={request.status} />
        </span>
        <span className="text-xl leading-snug font-bold wrap-anywhere">{request.title}</span>
        <span className="wrap-anywhere">
          {request.tenants.full_name}, {request.units.buildings.name}, logement {request.units.label}
        </span>
        <span className="text-muted">{formatDate(request.created_at)}</span>
      </span>
      <Icon name="next" className="size-6" />
    </Link>
  );
}
