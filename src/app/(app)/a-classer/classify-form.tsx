"use client";

import { useState } from "react";
import { classifyMessage } from "@/app/actions/tenants";
import { Form, Select } from "@/components/form";

export type TenantOption = {
  id: string;
  label: string;
  openRequests: { id: string; title: string }[];
};

export function ClassifyForm({ messageId, tenants }: { messageId: string; tenants: TenantOption[] }) {
  const [tenantId, setTenantId] = useState("");
  const openRequests = tenants.find((tenant) => tenant.id === tenantId)?.openRequests ?? [];

  return (
    <Form action={classifyMessage.bind(null, messageId)} submit="Relier le message">
      <Select
        label="Qui a écrit ?"
        name="tenant_id"
        value={tenantId}
        onChange={(event) => setTenantId(event.target.value)}
      >
        <option value="">Choisir un locataire</option>
        {tenants.map((tenant) => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.label}
          </option>
        ))}
      </Select>
      {openRequests.length > 0 && (
        <Select key={tenantId} label="À quelle demande ?" name="request_id" defaultValue="">
          <option value="">Créer une nouvelle demande</option>
          {openRequests.map((request) => (
            <option key={request.id} value={request.id}>
              {request.title}
            </option>
          ))}
        </Select>
      )}
    </Form>
  );
}
