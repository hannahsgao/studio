import { artworks } from "../artworks";
import { makeGallerySections } from "../gallery-sections";
import { Exhibition } from "./exhibition";
import "./exhibition.css";

export const metadata = {
  title: "Paintings — Hannah Gao",
  robots: { index: false, follow: false },
};

export default function ExhibitionPage() {
  const titles: Record<string, string> = {
    "/artwork/DONTLOOK-sketch.jpg": "Sketch",
    "/artwork/fresh.jpg": "In Bloom",
    "/artwork/DONTLOOKATME.jpg": "DONTLOOK (weird fishes)",
    "/artwork/mirror:rorrim.jpg": "mirror/rorrim",
  };
  const exhibitionWorks = artworks.map((artwork) => ({
    ...artwork,
    title: titles[artwork.src] ?? artwork.title,
  }));
  return <Exhibition sections={makeGallerySections(exhibitionWorks)} />;
}
