import Link from "next/link";
import type { ReactNode } from "react";
import { STATUSES, isStatus } from "@/lib/labels";
import { Icon, type IconName } from "./icons";

const button =
  "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-center text-[17px] font-bold disabled:cursor-wait disabled:opacity-70";
export const primaryButton = `${button} bg-primary text-white hover:bg-primary-dark`;
export const secondaryButton = `${button} border-2 border-primary bg-white text-primary hover:bg-primary-soft`;
export const dangerButton = `${button} bg-urgent text-white`;
export const textLink = "inline-flex min-h-11 items-center gap-1 font-bold text-primary hover:underline";
export const fieldStyle =
  "min-h-13 w-full rounded-xl border border-edge bg-white px-3 py-2 text-[17px] font-normal text-foreground placeholder:text-muted aria-invalid:border-2 aria-invalid:border-urgent";

export function PageHeader({
  title,
  back,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="bg-primary px-5 pt-5 pb-5 text-white md:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-1">
        {back && (
          <Link
            href={back.href}
            className="-mt-3 -ml-1.5 inline-flex min-h-11 items-center gap-1 self-start font-semibold hover:underline"
          >
            <Icon name="back" />
            {back.label}
          </Link>
        )}
        <h1 className="text-3xl leading-tight font-extrabold tracking-tight wrap-anywhere">{title}</h1>
        {children}
      </div>
    </header>
  );
}

export function PageBody({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="flex-1 px-5 py-5 md:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className={`flex flex-col gap-5 ${narrow ? "max-w-xl" : ""}`}>{children}</div>
      </div>
    </div>
  );
}

const badge = "inline-flex items-center gap-1 rounded-md py-0.5 pr-2 pl-1.5 text-[15px] font-bold";

export function UrgentBadge() {
  return (
    <span className={`${badge} bg-urgent text-white`}>
      <Icon name="warning" className="size-4" />
      Urgent
    </span>
  );
}

const STATUS_STYLE = {
  nouveau: ["bg-primary-soft text-primary", "dot"],
  en_cours: ["bg-progress", "clock"],
  regle: ["bg-done", "check"],
} as const;

export function StatusBadge({ status }: { status: string }) {
  if (!isStatus(status)) return null;
  const [style, icon] = STATUS_STYLE[status];
  return (
    <span className={`${badge} ${style}`}>
      <Icon name={icon} className="size-4" />
      {STATUSES[status]}
    </span>
  );
}

/** Message d'information ou d'alerte, toujours avec une icône et du texte. */
export function Notice({
  tone = "info",
  icon,
  children,
}: {
  tone?: "info" | "alert";
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl px-4 py-3 ${tone === "alert" ? "bg-urgent-soft" : "bg-primary-soft"}`}
    >
      <Icon
        name={icon ?? (tone === "alert" ? "warning" : "check")}
        className={`mt-0.5 size-5 ${tone === "alert" ? "text-urgent" : "text-primary"}`}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-line p-5">
      <p className="text-lg font-bold">{title}</p>
      {children}
    </div>
  );
}
