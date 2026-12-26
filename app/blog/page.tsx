import { SiteHeader } from "../site-header";
import { formatDate } from "./essay";

export const metadata = {
  title: "hannah gao ✶ | blog",
  description: "Essays by Hannah Gao.",
};

// New Frontiers is published but deliberately left off the index.
const posts = [
  { slug: "good-luck-automating", title: "good luck automating whatever the fuck this is", date: "2026-12-25" },
  { slug: "contradiction-multitudes", title: "contradiction, multitudes", date: "2026-12-22" },
  { slug: "thalassophilia", title: "thalassophilia", date: "2025-12-18" },
];

export default function BlogPage() {
  return (
    <>
      <SiteHeader currentPage="blog" />
      <main className="blog-page">
        <section className="blog-content" aria-label="Blog posts">
          <h1 className="visually-hidden">Blog</h1>
          <ul className="blog-index-list" role="list">
            {posts.map((post) => (
              <li key={post.slug}>
                <a href={`/blog/${post.slug}`}>{post.title}</a>
                <time dateTime={post.date}>{formatDate(post.date)}</time>
              </li>
            ))}
          </ul>
          <a className="blog-substack" href="https://hannahgao.substack.com/">
            substack<span aria-hidden="true">↗</span>
          </a>
        </section>
      </main>
    </>
  );
}
