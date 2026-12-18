import type { Artwork } from "./artworks";

type Captioned = Pick<Artwork, "title" | "medium" | "width" | "height" | "year">;

export function artworkDetails({ medium, width, height, year }: Captioned, sentenceCase = true) {
  return [
    medium && sentenceCase ? medium[0] + medium.slice(1).toLowerCase() : medium,
    width !== null && height !== null ? `${width} × ${height} in` : null,
    year,
  ].filter(Boolean).join(" · ");
}

export function ArtworkCaption({ artwork }: { artwork: Captioned }) {
  return (
    <figcaption className="artwork-details">
      <h2>{artwork.title}</h2>
      <p>{artworkDetails(artwork)}</p>
    </figcaption>
  );
}
