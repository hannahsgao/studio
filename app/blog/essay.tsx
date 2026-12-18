import type { ReactNode } from "react";
import { SiteHeader } from "../site-header";

/** 2025-12-18 → 12.18.2025 */
export const formatDate = (date: string) => date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$2.$3.$1");

export function Essay({ title, dek, date, children }: { title: string; dek: string; date: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader currentPage="blog" />
      <main className="blog-page">
        <article className="blog-content">
          <a className="blog-back" href="/blog" aria-label="back to writing">
            {"<-"}
          </a>
          <header className="blog-header">
            <h1 className="blog-title">{title}</h1>
            <p className="blog-dek">{dek}</p>
            <p className="blog-subtitle">
              <time dateTime={date}>{formatDate(date)}</time>
            </p>
          </header>
          <div className="blog-copy">{children}</div>
        </article>
      </main>
    </>
  );
}
