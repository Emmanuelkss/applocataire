"use client";

import { unstable_rethrow } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { setStatus, setUrgent } from "@/app/actions/requests";
import type { ActionState } from "@/components/form";
import { Icon } from "@/components/icons";
import { Notice, UrgentBadge, secondaryButton, textLink } from "@/components/ui";
import { STATUSES, type RequestStatus } from "@/lib/labels";
import { useShowSection } from "./sections";

export function Progress({
  id,
  status,
  urgent,
  hasReceipt,
}: {
  id: string;
  status: string;
  urgent: boolean;
  hasReceipt: boolean;
}) {
  const [shown, setShown] = useOptimistic(status);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const showSection = useShowSection();

  function run(action: () => Promise<ActionState>, optimistic?: RequestStatus) {
    startTransition(async () => {
      if (optimistic) setShown(optimistic);
      let message: string | undefined;
      try {
        message = (await action())?.error;
      } catch (thrown) {
        unstable_rethrow(thrown);
        message = "La connexion a échoué. Vérifiez votre réseau, puis réessayez.";
      }
      startTransition(() => setError(message));
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="titre-statut" className="text-lg font-bold">
          Où en est la réparation ?
        </h2>
        <div className="flex items-center gap-3">
          {urgent && <UrgentBadge />}
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setUrgent(id, !urgent))}
            className={`${textLink} cursor-pointer`}
          >
            {urgent ? "Retirer l’urgence" : "Marquer urgente"}
          </button>
        </div>
      </div>
      <div role="group" aria-labelledby="titre-statut" className="grid grid-cols-3 gap-1.5 md:max-w-xl">
        {(Object.keys(STATUSES) as RequestStatus[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={shown === value}
            onClick={() => shown !== value && run(() => setStatus(id, value), value)}
            className={`flex min-h-13 cursor-pointer items-center justify-center gap-1 rounded-lg font-semibold ${shown === value ? "bg-primary text-white" : "bg-primary-soft"}`}
          >
            {shown === value && <Icon name="check" />}
            {STATUSES[value]}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert">
          <Notice tone="alert">{error}</Notice>
        </div>
      )}
      {shown === "regle" && !hasReceipt && (
        <button type="button" onClick={() => showSection("recus")} className={`${secondaryButton} lg:hidden`}>
          <Icon name="receipt" />
          Joindre le reçu de la réparation
        </button>
      )}
    </div>
  );
}
