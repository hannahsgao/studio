import { ABOUT_PHOTO } from "../artworks";
import { AboutView } from "./about-view";
import { links } from "./links";
import { PhotoPreviews, PhotoRow } from "./photo-previews";
import { StickerNote } from "./sticker-note";
import { Stickers } from "./stickers";
import "./about.css";
import "./favorites-folder.css";
import "./photo-previews.css";
import "./stickers.css";

export const metadata = {
  title: "hannah gao ✶",
  description: "About Hannah Gao.",
};

export default function AboutPage() {
  return (
    <AboutView>
      <main className="about-page">
        <div className="about-content">
          <figure className="about-hero">
            <img
              src={ABOUT_PHOTO.src}
              width={2000}
              height={1500}
              srcSet="/artwork/studio-pic-1000.webp 1000w, /artwork/studio-pic-2000.webp 2000w"
              sizes="(max-width: 1064px) 100vw, 1000px"
              alt="painting a portrait in my basement studio in indiana"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>{ABOUT_PHOTO.title}, {ABOUT_PHOTO.year}</figcaption>
          </figure>
          <PhotoPreviews>
            <div className="intro">
              <h1>hi! i'm hannah</h1>
              <p>
                i grew up in indiana, and i'm a junior at stanford studying math, cs,
                and a bit of art practice. currently working on dots at openai full
                time.
              </p>
            </div>

            <section className="work">
              <h2>work</h2>
              <h3><time dateTime="2026">2026</time></h3>
              <ul className="about-list" role="list">
                <li>memory and personalization at openai</li>
                <PhotoRow album="sponsorship" prefix="co-directed sponsorships for " year="’26">treehacks</PhotoRow>
                <li><a href={links.interview}>interviewed sam altman</a></li>
              </ul>
              <h3><time dateTime="2025">2025</time></h3>
              <ul className="about-list" role="list">
                <PhotoRow album="poke" link={links.poke} label="Poke">design engineered at</PhotoRow>
                <PhotoRow album="branding" prefix="branding for " year="’25">treehacks</PhotoRow>
              </ul>
              <h3>earlier</h3>
              <ul className="about-list" role="list">
                <PhotoRow album="art" link={links.paintings} label="art">full time-ish</PhotoRow>
                <li>three national scholastic medals in art and writing</li>
                <li><a href={links.tiktok}>tiktok</a> <em>micro</em> influencing (16k+ followers, 4.5m+ views)</li>
              </ul>
            </section>

            <section className="play">
              <h2>play</h2>
              <ul className="about-list" role="list">
                <PhotoRow album="hiking" suffix=" + touching grass">hiking + backpacking</PhotoRow>
                <PhotoRow album="sketchbook" link={links.sketchbook} label="travel sketchbook">updating my</PhotoRow>
                <PhotoRow album="guitar">guitar! music!</PhotoRow>
                <li><a href="/blog">writing, sometimes</a></li>
                <li>crocheting pokémon and hats for my cat</li>
                <li>building keyboards</li>
                <li>competing in trap shooting</li>
              </ul>
            </section>

            <div className="end" id="favorites">
              <div>
                <p>
                  you can find me on <a href={links.twitter}>twitter</a>,{" "}
                  <a href={links.instagram}>instagram</a>, <a href={links.tiktok}>tiktok</a>,{" "}
                  and <a href={links.substack}>substack</a>,
                </p>
                <p>or email me at <a href={links.email}>hannahgaoart@gmail.com</a>.</p>
              </div>
              <a className="favorites-folder" href="/favorites">
                <img src="/about/favorites/sargent.webp" alt="" loading="lazy" />
                <img src="/about/favorites/hozier.webp" alt="" loading="lazy" />
                <img src="/about/favorites/irises.webp" alt="" loading="lazy" />
                <span>favorites</span>
              </a>
            </div>
            <Stickers />
          </PhotoPreviews>
        </div>
      </main>
      <StickerNote />
    </AboutView>
  );
}
