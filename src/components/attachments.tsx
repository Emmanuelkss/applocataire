import { textLink } from "./ui";

export type AttachmentRow = { id: string; status: string; content_type: string };

const UNAVAILABLE: Record<string, string> = {
  en_attente: "Photo en cours de réception.",
  echec: "La photo n’a pas pu être récupérée. Demandez au locataire de la renvoyer.",
  refuse: "Fichier refusé : seules les images de 10 Mo ou moins sont acceptées.",
};

export function Attachments({ items }: { items: AttachmentRow[] }) {
  return items.map((item, index) => {
    if (item.status !== "stocke") {
      return (
        <p key={item.id} className="text-muted">
          {UNAVAILABLE[item.status]}
        </p>
      );
    }
    const url = `/api/attachments/${item.id}`;
    // La plupart des navigateurs n'affichent pas le format HEIC des iPhone.
    if (/heic|heif/.test(item.content_type)) {
      return (
        <a key={item.id} href={url} target="_blank" className={textLink}>
          Ouvrir la photo {index + 1}
        </a>
      );
    }
    return (
      <a key={item.id} href={url} target="_blank" className="self-start rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- fichier privé, URL signée temporaire */}
        <img
          src={url}
          alt={`Photo ${index + 1} envoyée par le locataire, ouvrir en grand`}
          className="max-h-64 min-h-20 max-w-full rounded-2xl bg-done"
        />
      </a>
    );
  });
}
