const COTE_MAX = 1280;

/** Réduit la photo et la convertit en JPEG, pour rester sous 1 Mo. */
export async function reduirePhoto(fichier: File): Promise<File> {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * echelle));
  canvas.height = Math.max(1, Math.round(image.height * echelle));

  const dessin = canvas.getContext("2d");
  if (!dessin) throw new Error("Impossible de préparer la photo.");
  dessin.fillStyle = "white";
  dessin.fillRect(0, 0, canvas.width, canvas.height);
  dessin.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.8),
  );
  if (!blob) throw new Error("Impossible de préparer la photo.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}