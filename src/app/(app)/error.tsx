"use client";

import { useEffect } from "react";
import { PageBody, PageHeader, primaryButton } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHeader title="La page n’a pas pu s’afficher" />
      <PageBody narrow>
        <p className="text-lg">Vos données sont intactes. Vérifiez votre connexion, puis réessayez.</p>
        <button type="button" onClick={retry} className={primaryButton}>
          Réessayer
        </button>
      </PageBody>
    </>
  );
}
