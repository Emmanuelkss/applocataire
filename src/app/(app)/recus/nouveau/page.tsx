import type { Metadata } from "next";
import { ReceiptForm } from "@/components/receipt-form";
import { PageBody, PageHeader } from "@/components/ui";
import { today } from "@/lib/format";
import { requireOwnerId } from "@/lib/owner";
import { readReceiptOptions } from "@/lib/receipt-options";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nouveau reçu" };

export default async function NewReceiptPage() {
  const ownerId = await requireOwnerId();
  const options = await readReceiptOptions(await createClient());
  return (
    <>
      <PageHeader title="Nouveau reçu" back={{ href: "/recus", label: "Reçus" }} />
      <PageBody narrow>
        <ReceiptForm ownerId={ownerId} today={today()} {...options} />
      </PageBody>
    </>
  );
}
