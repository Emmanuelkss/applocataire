import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteReceipt } from "@/app/actions/receipts";
import { ConfirmButton } from "@/components/form";
import { Icon } from "@/components/icons";
import { ReceiptForm } from "@/components/receipt-form";
import { PageBody, PageHeader, secondaryButton } from "@/components/ui";
import { formatDay, formatMoney, today } from "@/lib/format";
import { requireOwnerId } from "@/lib/owner";
import { readReceiptOptions } from "@/lib/receipt-options";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Reçu" };

export default async function ReceiptPage({ params }: PageProps<"/recus/[id]">) {
  const ownerId = await requireOwnerId();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: receipt, error }, options] = await Promise.all([
    supabase
      .from("receipts")
      .select("id, amount_cents, spent_on, category, description, building_id, request_id, storage_path")
      .eq("id", id)
      .maybeSingle(),
    readReceiptOptions(supabase),
  ]);
  if (error) throw new Error(error.message);
  if (!receipt) notFound();

  return (
    <>
      <PageHeader title={formatMoney(receipt.amount_cents)} back={{ href: "/recus", label: "Reçus" }}>
        <p>Dépense du {formatDay(receipt.spent_on)}</p>
      </PageHeader>
      <PageBody narrow>
        {receipt.storage_path && (
          <a href={`/api/receipts/${id}/file`} target="_blank" className={secondaryButton}>
            <Icon name="receipt" />
            Voir le reçu
          </a>
        )}
        <ReceiptForm ownerId={ownerId} today={today()} receipt={receipt} {...options} />
        <ConfirmButton
          label="Supprimer ce reçu"
          question="Supprimer ce reçu et son fichier ? Cette action est définitive."
          confirm="Supprimer"
          action={deleteReceipt.bind(null, id)}
          className="min-h-11 cursor-pointer font-bold text-urgent hover:underline"
        />
      </PageBody>
    </>
  );
}
