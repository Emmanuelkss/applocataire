"use client";

import { useRef, useState, type ChangeEvent } from "react";

export default function ChampPhoto({ className }: { className: string }) {
  const champ = useRef<HTMLInputElement>(null);
  const [apercu, setApercu] = useState<string | null>(null);

  function choisirPhoto(event: ChangeEvent<HTMLInputElement>) {
    const fichier = event.target.files?.[0];
    if (apercu) URL.revokeObjectURL(apercu);
    setApercu(fichier ? URL.createObjectURL(fichier) : null);
  }

  function retirerPhoto() {
    if (apercu) URL.revokeObjectURL(apercu);
    if (champ.current) champ.current.value = "";
    setApercu(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        Photo (facultative)
        < input
          ref={champ}
          type="file"
          name="photo"
          accept="image/*"
          onChange={choisirPhoto}
          className={`${className} file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-foreground file:px-3 file:py-1 file:text-sm file:font-medium file:text-background`}
        />
      </label>

      {apercu && (
        <>
          <div
            role="img"
            aria-label="Aperçu de la photo choisie"
            className="h-48 rounded-lg border border-foreground/15 bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: `url("${apercu}")` }}
          />
          <button
            type="button"
            onClick={retirerPhoto}
            className="cursor-pointer self-start text-sm underline"
          >
            Retirer la photo
          </button>
        </>
      )}
    </div>
  );
}