import { ABOUT_PHOTO } from "../artworks";
import { SiteHeader } from "../site-header";
import { links } from "./links";
import { AboutPreviews } from "./previews";
import { Stickers } from "./stickers";
import "./about.css";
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
        <div className="about-content">
          <figure className="about-hero">
            <img
              src={ABOUT_PHOTO.src}
              srcSet="/artwork/studio-pic-1000.webp 1000w, /artwork/studio-pic-2000.webp 2000w"
              sizes="(max-width: 1064px) 100vw, 1000px"
              alt="painting a portrait in my basement studio in indiana"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>{ABOUT_PHOTO.title}, {ABOUT_PHOTO.year}</figcaption>
          </figure>
          <section className="about-copy" aria-label="About Hannah Gao">
            <div className="intro">
              <h1>hi! i'm hannah</h1>
              <p>
                i grew up in indiana, and i'm a junior at stanford studying math, cs,
                and a bit of art practice. currently working on dots at openai full
                time. some previous quests include:
              </p>
            </div>

            <section className="work">
              <Stickers group="typing" />
              <h2>work</h2>
              <ul className="about-list" role="list">
                <li>memory and personalization at openai</li>
                <li>co-directed sponsorships for treehacks ’26</li>
                <li><a href={links.interview}>interviewed sam altman</a> in front of 1300 hackers</li>
                <li>design engineered at <a href={links.poke}>Poke</a></li>
                <li>branding for treehacks ’25</li>
                <li>
                  <Stickers group="oils" />
                  <a href={links.paintings}>oil painting</a> full time-ish in my basement closet
                </li>
                <li>three national scholastic medals in art and writing</li>
                <li><a href={links.tiktok}>tiktok</a> <em>micro</em> influencing (16k+ followers, 4.5m+ views)</li>
              </ul>
            </section>

            <section className="play">
              <Stickers group="strings" />
              <h2>play</h2>
              <ul className="about-list" role="list">
                <li>hiking + backpacking + touching grass</li>
                <li>playing guitar, jamming with friends</li>
                <li>updating my <a href={links.sketchbook}>travel sketchbook</a></li>
              </ul>
              <Stickers group="yarn" />
              <ul className="about-list hobbies" role="list">
                <li>crocheting pokémon and hats for my cat</li>
                <li>building keyboards</li>
              </ul>
              <details>
                <summary>shooting trap back home in indiana</summary>
                <p>i won the indiana aim state title in sub-junior girls’ singles in 2021.</p>
              </details>
            </section>

            <div className="end">
              <Stickers group="ceramic" />
              <p>
                you can find me on <a href={links.twitter}>twitter</a>,{" "}
                <a href={links.instagram}>instagram</a>, and <a href={links.substack}>substack</a>,
              </p>
              <p>or email me at <a href={links.email}>hannahgaoart@gmail.com</a>.</p>
            </div>
          </section>
        </div>
      </main>
      <AboutPreviews />
    </>
  );
}
