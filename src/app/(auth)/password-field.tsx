"use client";

import { useState } from "react";
import { Field } from "@/components/form";
import { textLink } from "@/components/ui";

export function PasswordField({ hint, autoComplete }: { hint?: string; autoComplete: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <Field
        label="Mot de passe"
        name="password"
        type={visible ? "text" : "password"}
        hint={hint}
        autoComplete={autoComplete}
      />
      <button type="button" onClick={() => setVisible(!visible)} className={`${textLink} cursor-pointer`}>
        {visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      </button>
    </div>
  );
}
