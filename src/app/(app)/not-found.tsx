import Link from "next/link";
import { PageBody, PageHeader, primaryButton } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page introuvable" />
      <PageBody narrow>
        <p className="text-lg">Cet élément n’existe pas ou a été supprimé.</p>
        <Link href="/" className={primaryButton}>
          Retour à l’accueil
        </Link>
      </PageBody>
    </>
  );
}
