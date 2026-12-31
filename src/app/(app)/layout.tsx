import { connection } from "next/server";
import { Suspense } from "react";
import { Nav } from "@/components/nav";
import { textLink } from "@/components/ui";

/** Rappelle que rien n'est réellement envoyé quand SMS_MODE vaut « simulation ». */
async function SimulationBanner() {
  await connection();
  if (process.env.SMS_MODE !== "simulation") return null;
  return (
    <div className="flex items-center justify-between gap-x-4 bg-progress px-5 py-1 md:px-8">
      <p className="py-1">
        <strong>Simulation :</strong> aucun SMS réel
      </p>
      {process.env.NODE_ENV === "development" && (
        // Page de la branche integration/brayan, servie en développement seulement.
        <a href="/simulateur" className={`${textLink} text-foreground underline`}>
          Simulateur
        </a>
      )}
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <Suspense fallback={<div className="hidden w-56 shrink-0 border-r border-line md:block" />}>
        <Nav />
      </Suspense>
      <main className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
        <Suspense>
          <SimulationBanner />
        </Suspense>
        {children}
      </main>
    </div>
  );
}
