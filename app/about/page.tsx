import { ArtworkCaption } from "../artwork-caption";
import { ABOUT_PHOTO } from "../artworks";
import { SiteHeader } from "../site-header";
import { DesktopStickers, StickerStack } from "./stickers";
import "./stickers.css";

export const metadata = {
  title: "hannah gao ✶",
  description: "About Hannah Gao.",
};

export default function AboutPage() {
  return (
    <>
      <SiteHeader currentPage="about" />
      <main className="about-page">
        <h1 className="visually-hidden">Hannah Gao</h1>
        <div className="about-content">
          <figure className="about-hero">
            <img
              src={ABOUT_PHOTO.src}
              srcSet="/artwork/studio-pic-1000.webp 1000w, /artwork/studio-pic-2000.webp 2000w"
              sizes="(max-width: 1064px) 100vw, 1000px"
              alt={ABOUT_PHOTO.title}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <ArtworkCaption artwork={ABOUT_PHOTO} />
          </figure>
          <section className="about-copy" aria-label="About Hannah Gao">
            <div className="about-section">
              <p className="about-hello">
                hi! i'm hannah gao
                <StickerStack group="favorites" />
              </p>
              <p>
                i'm a rising junior at stanford studying math, cs, and a bit
                of art practice.
              </p>
              <p className="about-current">
                currently working on memory and personalization at openai.
                <StickerStack group="music" />
              </p>
            </div>

            <div className="about-section">
              <p>past lives include:</p>
              <ul className="about-list" role="list">
                <li>directing sponsorships at Treehacks</li>
                <li>design engineering at Poke</li>
                <li>
                  full-time oil painting
                  <StickerStack group="painting" />
                </li>
                <li>
                  <a href="https://www.tiktok.com/@yurtyobain/video/7093691695052918062?is_from_webapp=1&sender_device=pc">
                    tiktok
                  </a>{" "}
                  <em>micro</em> influencing
                </li>
              </ul>
            </div>

            <hr className="about-divider" />

            <div className="about-section">
              <p>
                you can find some of my ramblings on{" "}
                <a href="https://x.com/@hannahgao">twitter</a> or{" "}
                <a href="https://substack.com/@hannahgao">substack</a>,
              </p>
              <p>
                or just email me at{" "}
                <a href="mailto:hannahgaoart@gmail.com">
                  hannahgaoart@gmail.com
                </a>
                .
              </p>
            </div>
            <DesktopStickers />
          </section>
        </div>
      </main>
    </>
  );
}
