import { SiteHeader } from "../site-header";
import { LoosePrints } from "./loose-prints";
import "./favorites.css";

export const metadata = {
  title: "hannah gao ✶ | favorites",
  description: "A few of Hannah Gao’s favorite places, records, and works of art.",
};

export default function FavoritesPage() {
  return (
    <>
      <SiteHeader />
      <main className="about-page">
        <div className="favorites-content">
          <h1 className="favorites-title">
            <a className="blog-back" href="/#favorites" aria-label="favorites, back to about">
              {"<- favorites"}
            </a>
          </h1>
          <LoosePrints />
        </div>
      </main>
    </>
  );
}
