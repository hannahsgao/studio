import { SiteHeader } from "./site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="blog-page">
        <article className="blog-content">
          <header className="blog-header">
            <h1 className="blog-title">nothing here</h1>
            <p className="blog-dek">this page doesn&rsquo;t exist, or it moved.</p>
          </header>
          <div className="blog-copy">
            <p>
              try the <a href="/gallery">gallery</a>, the <a href="/sketchbooks">sketchbooks</a>,
              or <a href="/">start over</a>.
            </p>
          </div>
        </article>
      </main>
    </>
  );
}
