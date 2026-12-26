import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";

type SiteHeaderProps = {
  // Omitted on pages outside the menu, such as the 404.
  currentPage?: "gallery" | "about" | "blog" | "sketchbooks";
  galleryControl?: ReactNode;
  isInert?: boolean;
};

const pages = [
  { id: "about", href: "/", label: "about" },
  { id: "gallery", href: "/gallery", label: "gallery" },
  { id: "sketchbooks", href: "/sketchbooks", label: "sketchbooks" },
  { id: "blog", href: "/blog", label: "writing" },
] as const;

export function SiteHeader({
  currentPage,
  galleryControl,
  isInert = false,
}: SiteHeaderProps) {
  return (
    <header
      className={`site-header site-header--${currentPage ?? "other"}`}
      inert={isInert}
    >
      {currentPage !== "gallery" && (
        <div className="site-window-light" aria-hidden="true" />
      )}
      <a className="signature-slot" href="/" aria-label="Hannah Gao — home">
        <img
          src="/signature.svg?v=0d05a844"
          alt=""
          width="2503"
          height="1154"
          decoding="async"
        />
      </a>
      <nav className="site-navigation" aria-label="Main navigation">
        {pages.map((page) => (
          <a
            aria-current={page.id === currentPage ? "page" : undefined}
            className="route-link"
            href={page.href}
            key={page.id}
          >
            {page.label}
          </a>
        ))}
      </nav>
      {galleryControl && (
        <div className="site-view-control">{galleryControl}</div>
      )}
      <ThemeToggle />
    </header>
  );
}
