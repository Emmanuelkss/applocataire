import { notFound } from "next/navigation";
import Conversation from "./conversation";

export default function SimulateurPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Simulateur SMS</h1>
      <p className="text-sm opacity-70">
        Outil de développement. Aucun SMS n&apos;est envoyé.
      </p>

      <Conversation />
    </main>
  );
}