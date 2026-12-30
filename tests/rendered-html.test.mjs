import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import {
  ABOUT_PHOTO, GAP_INCHES, GRID_ONLY, GRID_SECTIONS, GRID_WORKS, SALON_GAP_INCHES, SECTIONS, STOOL_INCHES, WALL_WORKS,
  pixelsPerInch, wallSize,
} from "../app/artworks.ts";
import { reelResponse } from "../worker/reel-range.ts";
import { createReelWheel } from "../app/about/reel-input.ts";
import { reels, videoPath, posterPath } from "../app/about/reels.ts";
import { sheets } from "../app/favorites/prints.ts";
import { createWheelNavigation } from "../app/gallery-input.ts";
import { restoreTheme, themePreference } from "../app/theme.ts";
import { runInNewContext } from "node:vm";

import { createWheelTurns, oneSpreadPerSwipe, swipeToShelf } from "../app/sketchbooks/library-gestures.ts";
import { attachPageSwipe, releasePage } from "../public/sketchbooks/touch-pages.js";

async function render(pathname) {
  const url = new URL("../dist/server/index.js", import.meta.url);
  url.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(url.href);
  return worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

async function page(pathname) {
  const response = await render(pathname);
  assert.equal(response.status, 200, pathname);
  return response.text();
}

const attribute = (tag, name) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
const publicFile = (src) => existsSync(new URL(`../public${src}`, import.meta.url));

function assertNavigation(html, current) {
  const nav = html.match(/<nav[^>]*class="site-navigation"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(nav);
  const links = [...nav[1].matchAll(/<a\b([^>]*)>([^<]+)<\/a>/g)].map(([, tag, label]) => ({
    href: attribute(tag, "href"), label, current: attribute(tag, "aria-current"),
  }));
  assert.deepEqual(links, [
    ["about", "/", "about"], ["gallery", "/gallery", "gallery"],
    ["sketchbooks", "/sketchbooks", "sketchbooks"], ["blog", "/blog", "writing"],
  ].map(([id, href, label]) => ({ href, label, current: id === current ? "page" : undefined })));
  const toggle = /<div class="site-view-control"><button[^>]*class="gallery-mode-toggle"[^>]*>grid<\/button><\/div>/;
  const doomscroll = /<button[^>]+class="doomscroll-toggle"[^>]*role="switch"[^>]*aria-checked="false"[^>]*>doomscroll/;
  assert.equal(doomscroll.test(html), current === "about", "doomscroll starts off on About only");
  assert.equal(toggle.test(html), current === "gallery", "only the gallery has the grid switch");
  assert.equal(html.match(/<button[^>]+aria-label="Switch to dark mode"/g)?.length, 1);
}

test("the site starts light and restores only a saved dark preference before rendering", async () => {
  const html = await page("/");
  assert.match(html, /<html[^>]*data-theme="light"/);
  assert.ok(html.split("</head>")[0].includes(restoreTheme));
  for (const value of [null, "dark", "light", "unknown", "blocked"]) {
    const dataset = { theme: "light" };
    const localStorage = { getItem(key) {
      if (value === "blocked") throw new Error("Storage disabled");
      return key === themePreference ? value : null;
    } };
    runInNewContext(restoreTheme, { document: { documentElement: { dataset } }, localStorage });
    assert.equal(dataset.theme, value === "dark" ? "dark" : "light");
  }
});

test("every reel has a distinct link, playable asset and cover", () => {
  assert.ok(reels.length > 0);
  assert.equal(new Set(reels.map(reel => reel.id)).size, reels.length);
  assert.ok(reels.every(reel => !["guitar", "acoustic", "keys"].includes(reel.id)));
  for (const reel of reels) {
    assert.ok(publicFile(videoPath(reel)), reel.id);
    assert.ok(publicFile(posterPath(reel)), reel.id);
  }
});

test("reels use bounded fast-start encodes and preserve original links", () => {
  for (const reel of reels) {
    const file = readFileSync(new URL("../public" + videoPath(reel), import.meta.url));
    const original = statSync(new URL("../public/reels/" + reel.file + ".mp4", import.meta.url));
    assert.ok(file.length < original.size * .6, reel.id + " is smaller than its source");
    assert.ok(file.length < 4_000_000, reel.id + " stays within the streaming size budget");
    let offset = 0;
    const atoms = [];
    while (offset + 8 <= file.length) {
      const size = file.readUInt32BE(offset);
      if (size < 8 || offset + size > file.length) break;
      atoms.push(file.toString("ascii", offset + 4, offset + 8));
      offset += size;
    }
    assert.ok(atoms.includes("moov") && atoms.includes("mdat") &&
      atoms.indexOf("moov") < atoms.indexOf("mdat"), reel.id + " metadata precedes video bytes");
  }
});

test("a steady mouse wheel keeps advancing reels without a trackpad tail skipping any", () => {
  const turn = createReelWheel();
  const wheel = (deltaY, timeStamp, deltaMode = 0) => turn({ deltaY, timeStamp, deltaMode });
  assert.deepEqual(Array.from({ length: 11 }, (_, i) => wheel(100, i * 90)),
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  assert.equal(wheel(-40, 925), -1);
  const tail = [55, 72, 65, 49, 44, 39, 36, 18, 8, 5, 3, 1];
  assert.deepEqual(tail.map((y, i) => wheel(y, 1200 + 80 * i)).filter(Boolean), [1]);
  assert.equal(wheel(3, 2350, 1), 1);
  assert.equal(wheel(1, 2700, 2), 1);
});

test("each built video serves a two-byte probe without fetching the entire body", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  for (const item of reels) {
    const path = videoPath(item);
    const size = statSync(new URL("../public" + path, import.meta.url)).size;
    let cancelled = false;
    const response = await worker.fetch(new Request("https://hannahgao.studio" + path, {
      headers: { Range: "bytes=0-1" },
    }), { ASSETS: { fetch: () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array([0, 1, 2, 3])); },
      cancel() { cancelled = true; },
    }), { headers: { "Content-Type": "video/mp4" } }) } });
    assert.equal(response.status, 206, item.id);
    assert.equal(response.headers.get("content-range"), "bytes 0-1/" + size);
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.equal(response.headers.get("content-length"), "2");
    assert.match(response.headers.get("cache-control"), /immutable/);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([0, 1]));
    assert.ok(cancelled);
  }
});

test("abandoning a seek cancels the asset read even before the requested position", async () => {
  let stopped = false;
  const response = reelResponse(
    new Request("https://hannahgao.studio/reels/test.mp4", { headers: { Range: "bytes=50-" } }),
    new Response(new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(5)); },
      cancel() { stopped = true; },
    })), 100,
  );
  const reader = response.body.getReader();
  const pending = reader.read();
  await reader.cancel();
  assert.ok((await pending).done);
  assert.ok(stopped);
});

test("a reel seek slices across chunks and handles suffixes, bounds and stale validators", async () => {
  const clip = "0123456789";
  const read = (range, validator) => {
    const request = new Request("https://hannahgao.studio/reels/test.mp4", {
      headers: { Range: "bytes=" + range, ...(validator ? { "If-Range": validator } : {}) },
    });
    const chunks = new ReadableStream({
      start(controller) {
        for (let i = 0; i < clip.length; i += 3) controller.enqueue(new TextEncoder().encode(clip.slice(i, i + 3)));
        controller.close();
      },
    });
    return reelResponse(request, new Response(chunks, { headers: { ETag: '"v1"' } }), clip.length);
  };
  for (const [range, expected] of [["2-7", "234567"], ["5-", "56789"], ["-3", "789"], ["8-16", "89"], ["0-", clip]]) {
    const response = read(range, '"v1"');
    assert.equal(response.status, 206);
    assert.equal(await response.text(), expected);
  }
  for (const range of ["10-", "5-1", "-0"]) {
    const response = read(range);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get("content-range"), "bytes */10");
  }
  for (const response of [read("0-1", '"v0"'), read("0-1,5-6")]) {
    assert.equal(response.status, 200);
    assert.equal(await response.text(), clip);
  }
});

test("the front door is the about page, also at /about", async () => {
  for (const path of ["/", "/about"]) {
    const html = (await page(path)).replace(/<!--.*?-->/gs, "");
    assert.match(html, /<title>hannah gao ✶<\/title>/);
    assert.match(html, /aria-label="About Hannah Gao"/);
    const photo = html.match(/<figure class="about-hero">(<img\b[^>]+>)/)[1];
    assert.equal(attribute(photo, "src"), ABOUT_PHOTO.src);
    assert.equal(attribute(photo, "width"), "2000");
    assert.equal(attribute(photo, "height"), "1500");
    assert.match(html, /<figcaption[^>]*>home studio \(basement closet\), 2024<\/figcaption>/);
    assert.doesNotMatch(html, /class="choose"|data-version=|href="[^"]*\/lists\b|artists i listen to/i);
    assert.doesNotMatch(html, /class="gallery gallery--/);
    assertNavigation(html, "about");
    assert.doesNotMatch(html, /<video\b|<link[^>]*href="\/reels\//, "visiting About does not preload the feed");

    const main = html.match(/<main\b[^>]*>(.*?)<\/main>/s)[1];
    const plain = (markup) => markup.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").replace(/\s+/g, " ").trim();
    assert.equal(plain(main.match(/<div class="intro">.*?<p>(.*?)<\/p>/s)[1]), "i grew up in indiana, and i'm a junior at stanford studying math, cs, and a bit of art practice. currently working on dots at openai full time.");
    assert.doesNotMatch(plain(main), /adrianne lenker/i);
    assert.deepEqual([...main.matchAll(/<h2>(.*?)<\/h2>/gs)].map(([, title]) => title), ["work", "play"]);
    const items = (section) => [...section.matchAll(/<li\b[^>]*>(.*?)<\/li>/gs)].map(([, item]) => plain(item));
    const work = main.match(/<section class="work">(.*?)<\/section>/s)[1];
    const periods = [...work.matchAll(/<h3>(.*?)<\/h3>\s*<ul\b[^>]*>(.*?)<\/ul>/gs)];
    assert.deepEqual(periods.map(([, label, list]) => [plain(label), items(list).length]), [
      ["2026", 3], ["2025", 2], ["earlier", 3],
    ]);
    assert.deepEqual(items(work), [
      "memory and personalization at openai",
      "co-directed sponsorships for treehacks ’26",
      "interviewed sam altman",
      "design engineered at Poke",
      "branding for treehacks ’25",
      "full time-ish art",
      "three national scholastic medals in art and writing",
      "tiktok micro influencing (16k+ followers, 4.5m+ views)",
    ]);
    assert.deepEqual([...work.matchAll(/<span class="event-year"> (.*?)<\/span>/g)].map(m => m[1]), ["’26", "’25"]);
    const play = main.match(/<section class="play">(.*?)<\/section>/s)[1];
    assert.deepEqual(items(play), [
      "hiking + backpacking + touching grass",
      "updating my travel sketchbook",
      "guitar! music!",
      "writing, sometimes",
      "crocheting pokémon and hats for my cat",
      "building keyboards",
      "competing in trap shooting",
    ]);
    assert.match(play, /<li>competing in trap shooting<\/li>/);
    assert.doesNotMatch(play, /<details|<summary|sub-junior/);
    assert.deepEqual([...main.matchAll(/<a\b([^>]*)>(.*?)<\/a>/gs)].map(([, tag, text]) => [plain(text), attribute(tag, "href")]), [
      ["interviewed sam altman", "https://www.youtube.com/watch?v=FjlymGBt-vY&amp;t=2257s"],
      ["Poke", "https://poke.com/"],
      ["art", "/gallery"],
      ["tiktok", "https://www.tiktok.com/@yurtyobain"],
      ["travel sketchbook", "/sketchbooks"],
      ["writing, sometimes", "/blog"],
      ["twitter", "https://x.com/hannahgao"],
      ["instagram", "https://www.instagram.com/hannahsgao/"],
      ["tiktok", "https://www.tiktok.com/@yurtyobain"],
      ["substack", "https://substack.com/@hannahgao"],
      ["hannahgaoart@gmail.com", "mailto:hannahgaoart@gmail.com"],
      ["favorites", "/favorites"],
    ]);
    const row = main.match(/<div class="studio-row"[^>]*>(.*?)<\/div>/s)[1];
    const folder = row.match(/<a\b[^>]*href="\/favorites"[^>]*>(.*?)<\/a>/s);
    assert.ok(folder && folder.index > row.indexOf('data-sticker="eva"'));
    assert.match(folder[1], /id="favorites">favorites<\/span>/);
    const previews = [...main.matchAll(/<img\b[^>]*src="(\/about\/favorites\/[^"]+)"[^>]*>/g)];
    assert.deepEqual(previews.map(([, src]) => src), ["sargent", "hozier", "irises"].map(id => `/about/favorites/folder/${id}.webp`));
    for (const [img, src] of previews) {
      assert.ok(publicFile(src), src);
      assert.ok(folder[1].includes(img));
      assert.equal(attribute(img, "loading"), "lazy");
      assert.equal(attribute(img, "alt"), "");
    }
    assert.doesNotMatch(html, /id="link-preview"/);
    assert.equal(html.match(/id="note"/g)?.length, 1);
  }
});

test("favorites renders the loose prints and links back to the About folder", async () => {
  const html = await page("/favorites");
  assertNavigation(html, undefined);
  assert.match(html, /<a[^>]*href="\/#favorites"[^>]*>&lt;- favorites<\/a>/);
  const prints = sheets.flat();
  assert.equal(new Set(prints.map(print => print.file)).size, 36);
  const images = [...html.matchAll(/<button[^>]*aria-haspopup="dialog"[^>]*>(<img\b[^>]*>)<\/button>/g)];
  assert.equal(images.length, prints.length);
  for (const [index, [, img]] of images.entries()) {
    const { file, name, width, height, source } = prints[index];
    const src = `/about/favorites/${file}`;
    const small = `/about/favorites/small/${file}`;
    assert.equal(attribute(img, "src"), src);
    assert.equal(attribute(img, "srcSet"), `${small} 1x, ${src} 2x`);
    assert.equal(attribute(img, "loading"), index === 0 ? "eager" : "lazy");
    assert.ok(publicFile(small), small);
    assert.ok(publicFile(src), src);
    assert.equal(attribute(img, "alt").replaceAll("&#x27;", "'"), name);
    assert.equal(Number(attribute(img, "width")), width);
    assert.equal(Number(attribute(img, "height")), height);
    if (source) assert.equal(new URL(source.url).protocol, "https:");
  }
});

test("About bullets start with the selected stills and defer motion until interaction", async () => {
  const albums = {
    sponsorship: ["S19", "S05", "S06"],
    poke: ["P01"],
    branding: ["treehacks-25-site", "treehacks-25-mountains", "treehacks-25-rings", "B03", "B36", "B01", "B11"],
    art: ["genesis-640", "blame-640", "anubis-dream-640"],
    hiking: ["H06", "H04", "H30"],
    sketchbook: ["tre-cime", "yosemite", "boston"],
    guitar: ["G01", "G03", "G05", "G14"],
  };
  for (const path of ["/", "/about"]) {
    const html = await page(path);
    const rows = [...html.matchAll(/<li\b[^>]*data-album="([^"]+)"[^>]*>(.*?)<\/li>/gs)];
    assert.deepEqual(rows.map(([, name]) => name), Object.keys(albums));
    for (const [, name, row] of rows) {
      const trigger = row.match(/<button\b[^>]*class="photo-trigger"[^>]*>/)[0];
      assert.equal(attribute(trigger, "aria-expanded"), "false");
      assert.equal(attribute(trigger, "aria-controls"), `photos-${name}`);
      const panel = row.match(/<div\b[^>]*id="photos-[^"]+"[^>]*>/)[0];
      assert.equal(attribute(panel, "id"), attribute(trigger, "aria-controls"));
      assert.match(panel, /\binert\b/);
      assert.match(panel, /\bhidden\b/, "unseen photo fans must not issue image requests");
      const images = [...row.matchAll(/<img\b[^>]*>/g)].map(([tag]) => {
        assert.equal(attribute(tag, "loading"), "lazy");
        const src = attribute(tag, "src");
        assert.ok(publicFile(src), src);
        return src;
      });
      const directory = name === "art" ? "/artwork/grid" : "/about/previews";
      assert.deepEqual(images, albums[name].map(id => `${directory}/${id}.webp`));
    }
    assert.doesNotMatch(html, /<img\b[^>]*-motion\.webp/);
  }
  for (const id of [...albums.poke, ...albums.guitar]) {
    assert.ok(publicFile(`/about/previews/${id}-motion.webp`), id);
  }
});

test("About keeps the nine captioned stickers in one row after the contact links", async () => {
  const html = await page("/about");
  const row = html.match(/<div class="studio-row"[^>]*>(.*?)<\/div>/s);
  assert.ok(row && row.index > html.indexOf('href="mailto:'));
  const buttons = [...row[1].matchAll(/<button\b([^>]*class="sticker [^"]+"[^>]*)>(.*?)<\/button>/gs)];
  const stickers = buttons.map(([, tag, contents]) => {
    const src = attribute(contents, "src");
    assert.match(src, /^\/about\/[\w-]+\.webp$/);
    assert.ok(publicFile(src), src);
    return [src, attribute(tag, "aria-label")];
  });
  assert.deepEqual(stickers, [
    ["/about/paint-palette.webp", "old palette"],
    ["/about/brush-mug.webp", "brush mug"],
    ["/about/painted-cat-mug.webp", "adrianne lenker cat mug"],
    ["/about/white-electric.webp", "my steve vai ibanez"],
    ["/about/taylor-acoustic.webp", "my lovely taylor"],
    ["/about/crochet-magikarp-hat.webp", "crochet magikarp hat"],
    ["/about/crochet-mudkip.webp", "crochet mudkip"],
    ["/about/pumpkin-hat-cat.webp", "boots in a pumpkin hat"],
    ["/about/evangelion-keyboard.webp", "evangelion keeb"],
  ]);
});

test("the gallery server-renders every grid work in order, with previews and captions", async () => {
  const html = await page("/gallery");
  assert.match(html, /<meta property="og:image" content="https:\/\/hannahgao\.studio\/artwork\/studio-pic\.jpg"\/>/);
  assert.match(html, /class="gallery gallery--editorial"/);
  assert.match(html, /aria-label="Artwork gallery"/);
  assertNavigation(html, "gallery");
  assert.ok(html.indexOf('class="gallery-mode-toggle"') < html.indexOf('class="theme-toggle"'),
    "the grid switch comes before the theme button in keyboard order");

  const images = [...html.matchAll(/<img[^>]+src="(\/artwork\/[^"]+)"[^>]*>/g)];
  assert.deepEqual(images.map(([, src]) => src), GRID_WORKS.map((work) => work.src));
  assert.deepEqual([...html.matchAll(/<source[^>]+srcSet="([^"]+)"/g)].map(([, src]) => src),
    GRID_WORKS.map((work) => work.preview));
  assert.equal(html.match(/class="artwork-details"/g).length, GRID_WORKS.length);
  assert.match(html, /<h2>In Bloom<\/h2><p>Oil on canvas · 24 × 36 in · 2024<\/p>/);
  assert.match(html, /aria-label="Focus Genesis, 24 by 36 inches, 2023"/);
  for (const [tag] of images) {
    assert.match(tag, /width="\d+" height="\d+"/);
    assert.match(tag, /decoding="async"/);
  }
  assert.equal(images.filter(([tag]) => tag.includes('loading="eager"')).length, 6);
  assert.equal(images.filter(([tag]) => tag.includes('fetchPriority="high"')).length, 1);
  assert.match(html, /class="editorial-gallery justified-gallery"/, "phones get the justified grid first");
  assert.match(html, /<h2>Bastion<\/h2>/, "the grid includes grid-only works");
});

test("walls keep their order and works; added art stays grid-only", () => {
  assert.deepEqual(SECTIONS.map((section) => [section.title, section.works.map((work) => work.title)]), [
    ["2026", ["Stanford studio", "DONTLOOK (sketch)", "DONTLOOK (weird fish)"]],
    ["loose strings", ["Heritage", "Genesis", "Unravel", "In Bloom", "Rising"]],
    ["girl", ["Hands Off", "Knife, Point", "The Walls We Build", "Anubis Dream"]],
    ["liminal", ["Inside Out", "Wash", "Oasis", "mirror:rorrim", "Reflection"]],
    ["cats, sketches", ["Roar", "Cozy", "Boots", "Pick", "Gotcha", "Cows", "Still Life: Egg", "Still Life"]],
  ]);
  assert.deepEqual(SECTIONS.filter((section) => section.salon).map((section) => section.title), ["cats, sketches"]);
  assert.deepEqual(GRID_ONLY.map((work) => work.title), ["Bastion", "Red Poppies", "From Within", "Am I - I Am", "Decay", "Paint Palette", "Headspace", "Landscape at Sunset"]);
  assert.equal(GRID_WORKS.filter(work => work.title === "Gotcha").length, 1);
  assert.deepEqual(GRID_SECTIONS.find((section) => section.id === "loose-strings").works.map((work) => work.title),
    ["Heritage", "Genesis", "Unravel", "In Bloom", "Rising", "Bastion", "Red Poppies"], "grid-only works join loose strings in the grid");
  assert.equal(GRID_WORKS.length, WALL_WORKS.length + GRID_ONLY.length);
  const sources = [...WALL_WORKS, ...GRID_ONLY].map((work) => work.src);
  assert.equal(new Set(sources).size, sources.length);
  const [studio, sketch, painting] = SECTIONS[0].works;
  assert.equal(studio.width, null);
  assert.ok(wallSize(studio).width > 0);
  assert.deepEqual(wallSize(sketch), { width: 5, height: 7 });
  assert.deepEqual(wallSize(painting), { width: 36, height: 48 });
});

test("every image the site references exists", () => {
  const files = [...WALL_WORKS, ...GRID_ONLY].flatMap((work) => [work.src, work.preview, work.scale]);
  files.push(ABOUT_PHOTO.src, "/artwork/studio-pic-1000.webp", "/artwork/studio-pic-2000.webp",
    "/sketchbooks/covers/minimole-800.webp", "/sketchbooks/covers/s1-800.webp", "/sketchbooks/covers/s2-800.webp", "/gallery/studio-stool-1x.webp", "/gallery/studio-stool-2x.webp",
    "/gallery/plaster-grain.webp", "/gallery/windowlight.svg", "/gallery/willow-wall.webp",
    "/gallery/willow-floor.webp", "/blog/thalassophilia.webp",
    "/blog/good-luck-automating.jpg", "/signature.svg");
  for (const src of files) {
    assert.ok(publicFile(src), `${src} is missing`);
    // Cloudflare redirects paths with ":" or "@" to an escaped copy, which browsers fail to load.
    assert.match(src, /^[\w./-]+$/, `${src} needs a plain file name`);
  }
});

test("physical-scale walls fit laptop viewports beside the stool", () => {
  for (const [width, height] of [[900, 400], [900, 600], [1280, 720], [1920, 1080]]) {
    const scale = pixelsPerInch(SECTIONS, width, height);
    assert.ok(scale >= 1 && scale <= 8);
    const gutter = Math.max(52, Math.min(84, width * 0.06));
    const available = width - 2 * gutter - 28 - STOOL_INCHES.width * scale;
    for (const section of SECTIONS) {
      const sizes = section.works.map(wallSize);
      for (const size of sizes) assert.ok(size.height * scale <= height - 280 + 0.001);
      if (!section.salon) {
        const wall = sizes.reduce((sum, size) => sum + size.width, 0) + GAP_INCHES * (sizes.length - 1);
        assert.ok(wall * scale <= available + 0.001, section.title);
      } else {
        // Four columns over two rows.
        const columns = sizes.slice(0, 4).map((size, index) => Math.max(size.width, sizes[index + 4].width));
        assert.ok((columns.reduce((sum, size) => sum + size, 0) + 3 * SALON_GAP_INCHES) * scale <= available);
        const rows = Math.max(...sizes.slice(0, 4).map((size) => size.height))
          + Math.max(...sizes.slice(4).map((size) => size.height)) + SALON_GAP_INCHES;
        assert.ok(rows * scale <= height - 280);
      }
    }
  }
  assert.equal(pixelsPerInch([], 1280, 720), 8);
});

test("wheel navigation responds to small deltas and limits rapid section changes", () => {
  const navigate = createWheelNavigation();
  const input = (timeStamp, deltaX, deltaY = 0) => navigate({ timeStamp, deltaX, deltaY, deltaMode: 0 }, 720);
  assert.equal(input(0, 8), 0);
  assert.equal(input(16, 8), 0);
  assert.equal(input(32, 8), 1);
  assert.equal(input(48, 120), 0);
  assert.equal(input(100, 80), 0);
  assert.equal(input(200, 40), 0);
  assert.equal(input(300, 6), 0);
  assert.equal(input(400, 2), 0);
  assert.equal(input(480, 24), 1);
  assert.equal(input(500, -120), 0);
  assert.equal(input(700, 3, -24), -1);
  assert.equal(input(1000, 24, 3), 1);
});

test("sustained scrolling keeps moving, but a fading tail does not", () => {
  const navigate = createWheelNavigation();
  const input = (timeStamp, deltaX) => navigate({ timeStamp, deltaX, deltaY: 0, deltaMode: 0 }, 720);
  assert.equal(input(0, 24), 1);
  for (const time of [80, 160, 240, 320, 400]) assert.equal(input(time, 24), 0);
  assert.equal(input(480, 24), 1);
  for (const time of [560, 640, 720, 800, 880, 960, 1040, 1120]) assert.equal(input(time, 1), 0);
});

test("wheel navigation normalizes line and page scrolling and allows reversals", () => {
  const navigate = createWheelNavigation();
  assert.equal(navigate({ timeStamp: 0, deltaX: 0, deltaY: -2, deltaMode: 1 }, 720), -1);
  assert.equal(navigate({ timeStamp: 300, deltaX: 0, deltaY: 1, deltaMode: 2 }, 720), 1);
  assert.equal(navigate({ timeStamp: 600, deltaX: 18, deltaY: 0, deltaMode: 0 }, 720), 0);
  assert.equal(navigate({ timeStamp: 620, deltaX: -10, deltaY: 0, deltaMode: 0 }, 720), 0);
  assert.equal(navigate({ timeStamp: 640, deltaX: -14, deltaY: 0, deltaMode: 0 }, 720), -1);
});

test("the blog lists public essays newest first", async () => {
  const html = await page("/blog");
  assert.match(html, /<title>hannah gao ✶ \| blog<\/title>/);
  assert.match(html, /<h1 class="visually-hidden">Blog<\/h1>/);
  const entries = html.matchAll(/<a href="\/blog\/([^"]+)">([^<]+)<\/a><time dateTime="([^"]+)">([^<]+)<\/time>/g);
  assert.deepEqual(Array.from(entries, entry => entry.slice(1)), [
    ["good-luck-automating", "good luck automating whatever the fuck this is", "2026-12-25", "12.25.2026"],
    ["contradiction-multitudes", "contradiction, multitudes", "2026-12-22", "12.22.2026"],
    ["thalassophilia", "thalassophilia", "2025-12-18", "12.18.2025"],
  ]);
  assert.ok(html.includes('href="https://hannahgao.substack.com/">more on substack</a>'));
  assert.doesNotMatch(html, /new-frontiers|new frontiers/);
  assertNavigation(html, "blog");
});

test("the essays render in full", async () => {
  const essays = {
    "/blog/good-luck-automating": [/<title>hannah gao ✶ \| good luck automating whatever the fuck this is<\/title>/,
      /a mid-singularity rant on art, ambition, and the immortality of ego/, /dateTime="2026-12-25">12\.25\.2026<\/time>/,
      /<blockquote><p>“but - but being technical/, /<em>be<\/em> messy and human/, /we are all cooked anyway\./,
      /href="https:\/\/www\.frontiersin\.org\/journals\/psychology\/articles\/10\.3389\/fpsyg\.2024\.1497469\/full"/,
      /Electric Daisy Carnival/],
    "/blog/contradiction-multitudes": [/<title>hannah gao ✶ \| contradiction, multitudes<\/title>/,
      /<p class="blog-dek">journal entry<\/p>/, /dateTime="2026-12-22">12\.22\.2026<\/time>/,
      /An excerpt from a group journaling session/, /<blockquote>.*Walt Whitman.*<\/blockquote>/,
      /To many more floor-times!/],
    "/blog/thalassophilia": [/<title>hannah gao ✶ \| thalassophilia<\/title>/, /on escaping the cornfields/,
      /dateTime="2025-12-18">12\.18\.2025<\/time>/, /src="\/blog\/thalassophilia\.webp"/,
      /Lately I’ve been restless as ever\./, /I will choose again and again to dive\./],
    "/blog/new-frontiers": [/<title>hannah gao ✶ \| new frontiers<\/title>/, /my notes-app musings on the next few years/,
      /dateTime="2026-06-23">06\.23\.2026<\/time>/, /Many undercurrents and overcurrents have pushed AI/,
      /<p>How do we earn back trust\?<\/p>/, /America needs a new[\s\S]*frontier\./],
  };
  for (const [path, patterns] of Object.entries(essays)) {
    const html = await page(path);
    for (const pattern of patterns) assert.match(html, pattern, path);
    assertNavigation(html, "blog");
  }
  const thalassophilia = await page("/blog/thalassophilia");
  assert.equal(thalassophilia.match(/class="blog-section-number"/g).length, 7);
  const frontiers = await page("/blog/new-frontiers");
  assert.equal(frontiers.match(/<ul[^>]*class="blog-list"[^>]*>([\s\S]*?)<\/ul>/)[1].match(/<li>/g).length, 2);
});

test("the essay cover appears in the header and link previews", async () => {
  const html = await page("/blog/good-luck-automating");
  const src = "/blog/good-luck-automating.jpg";
  const header = html.match(/<header class="blog-header">([\s\S]*?)<\/header>/)[1];
  const image = header.match(/<img\b[^>]+>/)[0];
  assert.equal(attribute(image, "src"), src);
  assert.equal(attribute(image, "width"), "1200");
  assert.equal(attribute(image, "height"), "675");
  assert.ok(attribute(image, "alt"));
  for (const name of ['property="og:image"', 'name="twitter:image"']) {
    assert.ok(html.includes(`<meta ${name} content="https://hannahgao.studio${src}"`));
  }
});

test("footnotes start with hidden previews and preserve two-way navigation", async () => {
  const html = await page("/blog/good-luck-automating");
  const refs = html.match(/<sup class="footnote-ref">.*?<\/sup>/g);
  assert.equal(refs?.length, 3);
  for (const [i, ref] of refs.entries()) {
    const n = i + 1;
    assert.ok(ref.includes(`id="ref-${n}" href="#note-${n}"`));
    assert.equal(attribute(ref, "aria-describedby"), `note-text-${n}`);
    assert.equal(attribute(ref, "aria-expanded"), "false");
    assert.equal(attribute(ref, "aria-controls"), `preview-${n}`);
    assert.ok(ref.includes(`<span id="preview-${n}"`));
    assert.match(ref, /<span [^>]*role="note"[^>]* inert=""/);
    assert.ok(html.includes(`<li id="note-${n}"><a href="#ref-${n}"`));
    assert.ok(html.includes(`<p id="note-text-${n}">`));
  }
  const study = attribute(html.match(/<p id="note-text-2">.*?<\/p>/)[0], "href");
  assert.ok(study && refs[1].includes(`href="${study}">Frontiers in Psychology</a>`));
});

// Plays wheel deltas through the sketchbook's page turner with a fake clock.
// `busyFor` ms after each turn, the reader is still drawing it.
function playWheel(t, events, busyFor = 340) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const turns = [];
  let clock = 0;
  let busyUntil = -Infinity;
  const { wheel, stop } = createWheelTurns((direction) => {
    if (clock < busyUntil) return false;
    turns.push(direction);
    busyUntil = clock + busyFor;
    return true;
  });
  for (const [gap, deltaY, deltaMode = 0, deltaX = 0] of events) {
    t.mock.timers.tick(gap);
    clock += gap;
    wheel({ timeStamp: clock, deltaX, deltaY, deltaMode });
  }
  for (let i = 0; i < 40; i++) { t.mock.timers.tick(50); clock += 50; }
  stop();
  t.mock.timers.reset();
  return turns;
}
const stroke = (peak = 40, sign = 1, decay = 0.94) => [
  ...[1, 2, 3, 4, 5, 6].map((step) => [16, sign * peak * step / 6]),
  ...Array.from({ length: 120 }, (_, i) => peak * decay ** i).filter((size) => size >= 0.5).map((size) => [16, sign * size]),
];

test("a trackpad flick turns one spread, however long it coasts", (t) => {
  assert.deepEqual(playWheel(t, stroke()), [1]);
  assert.deepEqual(playWheel(t, stroke(8)), [1]);
  assert.deepEqual(playWheel(t, [[16, 2], [16, 3], [16, 3], [16, 2], [16, 1]]), [], "a nudge stays put");
});

test("each new flick turns another spread, even while the last one coasts", (t) => {
  const first = stroke().slice(0, 18);
  assert.deepEqual(playWheel(t, [...first, ...stroke()]), [1, 1]);
  assert.deepEqual(playWheel(t, [...first, ...stroke().slice(0, 18), ...stroke()]), [1, 1, 1]);
  assert.deepEqual(playWheel(t, [...first, ...stroke(40, -1)]), [1, -1], "a flick back turns back");
});

test("mouse notches and line ticks turn a spread each, queued behind the animation", (t) => {
  assert.deepEqual(playWheel(t, Array(4).fill([120, 100])), [1, 1, 1, 1]);
  assert.deepEqual(playWheel(t, Array(4).fill([200, 4])), [1, 1, 1, 1], "small macOS notches still turn");
  assert.deepEqual(playWheel(t, Array(3).fill([80, 3, 1])), [1, 1, 1]);
  assert.deepEqual(playWheel(t, [[16, 100], [16, 100], [16, 100]]), [1], "a fast spin is one gesture");
  assert.deepEqual(playWheel(t, [[200, 100], [200, -100]]), [1, -1]);
});

test("every page carries the site icons", async () => {
  for (const path of ["/", "/favorites", "/gallery", "/blog", "/blog/thalassophilia", "/sketchbooks"]) {
    const icons = [...(await page(path)).matchAll(/<link\b([^>]*)>/g)]
      .map(([, tag]) => ({ rel: attribute(tag, "rel"), href: new URL(attribute(tag, "href"), "https://hannahgao.studio").pathname, sizes: attribute(tag, "sizes") }))
      .filter((icon) => icon.rel === "icon" || icon.rel === "apple-touch-icon");
    assert.deepEqual(icons, [
      { rel: "icon", href: "/favicon.ico", sizes: "16x16 32x32 48x48 64x64" },
      { rel: "icon", href: "/favicon.png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
    ], path);
  }
  const png = readFileSync(new URL("../public/favicon.png", import.meta.url));
  assert.equal(png.readUInt32BE(16), 192);
});

test("scrolling a sketchbook settles one spread through diagonal momentum and reverses deliberately", () => {
  const turns = [];
  let busy = false;
  let listener;
  const space = {};
  const doc = {
    querySelector: selector => selector === ".reading-space" ? space : { click: () => turns.push(selector) },
    getElementById: () => ({ hasAttribute: () => busy }),
    addEventListener: (_, callback) => { listener = callback; },
    removeEventListener: (_, callback) => { assert.equal(callback, listener); listener = null; },
  };
  const stop = oneSpreadPerSwipe(doc);
  function scroll(timeStamp, deltaX, deltaY, extra = {}) {
    let intercepted = false;
    listener({ timeStamp, deltaX, deltaY, deltaMode: 0, cancelable: true,
      target: { closest: selector => selector === ".reading-space" ? space : null },
      preventDefault() {}, stopPropagation() { intercepted = true; }, ...extra });
    return intercepted;
  }
  scroll(0, 0, 12);
  assert.deepEqual(turns, []);
  scroll(12, 1, 25);
  scroll(20, 20, -1);
  scroll(30, 6, 100, { cancelable: false });
  assert.deepEqual(turns, ["#next"]);
  scroll(60, 1, -40);
  assert.deepEqual(turns, ["#next", "#prev"]);
  assert.equal(scroll(250, 0, 80, { ctrlKey: true }), false);
  busy = true;
  scroll(300, 4, 0, { deltaMode: 1 });
  busy = false;
  scroll(480, 4, 0, { deltaMode: 1 });
  assert.deepEqual(turns, ["#next", "#prev", "#next"]);
  stop();
  assert.equal(listener, null);
});

test("a slow page can be put back, a short flick turns it, and a reversal cancels", () => {
  assert.equal(releasePage(15, 370, 1.5), false);
  assert.equal(releasePage(76, 370, 0), false);
  assert.equal(releasePage(76, 370, .55), true);
  assert.equal(releasePage(175, 370, 0), true);
  assert.equal(releasePage(175, 370, -.55), false);
});

test("mobile paper tracks the finger across the full spread and leaves vertical motion alone", () => {
  const listeners = {};
  const frame = {
    addEventListener(name, callback) { listeners[name] = callback; },
    getBoundingClientRect: () => ({ width: 360 }),
    ownerDocument: { defaultView: new EventTarget() },
  };
  const leaf = { isConnected: true, getBoundingClientRect: () => ({ left: 180, top: 0, width: 180, height: 275 }) };
  const turns = [], taps = [], motion = [];
  attachPageSwipe(frame, {
    afterHome: fn => fn(), press: () => leaf, corner: () => 0, tap: () => taps.push(true),
    begin: dir => ({ dir }), draw: (_, fraction) => motion.push(fraction),
    finish: (state, commit) => turns.push([state.dir, commit]),
  });
  function touch(name, x, y, timeStamp) {
    const points = [{ clientX: x, clientY: y }];
    listeners[name]({ touches: points, changedTouches: points, timeStamp });
  }
  touch("touchstart", 300, 150, 0);
  touch("touchmove", 290, 60, 70);
  touch("touchend", 150, 40, 200);
  assert.deepEqual([turns, taps, motion], [[], [], []]);
  touch("touchstart", 300, 150, 250);
  touch("touchmove", 210, 160, 350);
  assert.deepEqual(motion, [.25]);
  touch("touchend", 120, 158, 460);
  touch("touchstart", 300, 150, 500);
  touch("touchmove", 155, 140, 590);
  listeners.touchcancel();
  touch("touchstart", 300, 150, 700);
  touch("touchend", 302, 152, 740);
  assert.deepEqual(turns, [[1, true], [1, false]]);
  assert.equal(taps.length, 1);
});

test("only a downward pull in the sketchbook margin at the top returns to the shelf", () => {
  const page = { scrollY: 0 };
  const host = {
    ownerDocument: { defaultView: page },
    setAttribute() {}, removeAttribute() {},
    style: { setProperty() {}, removeProperty() {} },
  };
  const doc = new EventTarget();
  doc.querySelector = selector => selector === ".book-frame-host--library" ? host : null;
  let closes = 0;
  const stop = swipeToShelf(doc, () => closes++);
  function pull(start, fingers = 1) {
    doc.closest = selectors => selectors.split(", ").includes(start) ? doc : null;
    const touch = { screenX: 120, screenY: 100 };
    const end = { screenX: 125, screenY: 190 };
    const send = (type, touches) => doc.dispatchEvent(Object.assign(new Event(type, { cancelable: true }),
      { touches, changedTouches: [end] }));
    send("touchstart", Array(fingers).fill(touch));
    const consumed = !send("touchmove", [end]);
    send("touchend", []);
    return consumed;
  }
  for (const target of [".book-frame", ".rail", "button", "a", "dialog"]) {
    assert.equal(pull(target), false, target);
  }
  assert.equal(pull("margin", 2), false);
  page.scrollY = 60;
  assert.equal(pull("margin"), false);
  assert.equal(closes, 0);
  page.scrollY = 0;
  assert.equal(pull("margin"), true);
  assert.equal(closes, 1);
  stop();
  assert.equal(pull("margin"), false);
});

test("sketchbooks opens on three closed covers that remember their spread", async () => {
  for (const [path, s1Page] of [["/sketchbooks", 2], ["/sketchbooks?book=s1&page=36", 36]]) {
    const html = await page(path);
    assert.match(html, /<nav[^>]+aria-label="Sketchbook volumes"/);
    for (const id of ["minimole", "s1", "s2"]) {
      const cover = `/sketchbooks/covers/${id}-800.webp`;
      assert.ok(html.includes(`src="${cover}"`));
      const webp = readFileSync(new URL(`../public${cover}`, import.meta.url));
      assert.ok(webp.includes("ALPH"), `${id} should keep its transparent edges`);
      assert.ok(html.includes(`href="/sketchbooks?book=${id}&amp;page=${id === "s1" ? s1Page : 2}#open"`));
    }
    assert.doesNotMatch(html, /<iframe\b|class="volume-back"/);
    assertNavigation(html, "sketchbooks");
  }
});

test("the original sketchbook address forwards to the library", async () => {
  for (const query of ["", "?book=s1", "?book=s2&page=12"]) {
    const response = await render(`/sketchbook${query}`);
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), `http://localhost/sketchbooks${query}`);
  }
});

test("a missing page says so, inside the site, with a 404", async () => {
  for (const path of ["/gallery-exhibit", "/nope"]) {
    const response = await render(path);
    assert.equal(response.status, 404, path);
    const html = await response.text();
    assert.match(html, /<meta content="noindex" name="robots"\/>/);
    assert.match(html, /<h1 class="blog-title">nothing here<\/h1>/);
    assertNavigation(html, undefined);
  }
});
