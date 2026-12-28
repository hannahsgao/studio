export type Artwork = {
  src: string;
  /** Grid and editorial preview, and the full image's pixel size. */
  preview: string;
  pixels: { width: number; height: number };
  /** Small image for the physical-scale wall and its navigator. */
  scale: string;
  title: string;
  /** Physical size in inches, or null when it should not be shown. */
  width: number | null;
  height: number | null;
  medium: string | null;
  year: string;
  /** Size on the wall in inches, for works without physical dimensions. */
  wall?: { width: number; height: number };
  /** For grid-only works: the section they join, at its end, in the grid. */
  gridSection?: string;
};

export type Section = { id: string; title: string; salon?: boolean; works: Artwork[] };

function work(
  file: string, title: string, year: string, medium: string | null,
  inches: [number, number] | null, pixels: [number, number], preview: string,
  extra: Partial<Artwork> = {},
): Artwork {
  return {
    src: `/artwork/${file}.jpg`,
    preview: `/artwork/${preview}.webp`,
    pixels: { width: pixels[0], height: pixels[1] },
    scale: `/artwork/scale/${file}.webp`,
    title,
    width: inches?.[0] ?? null,
    height: inches?.[1] ?? null,
    medium,
    year,
    ...extra,
  };
}

/** The walls of the gallery, in order. The grid shows the same order, then GRID_ONLY. */
export const SECTIONS: Section[] = [
  { id: "dontlook", title: "2026", works: [
    work("studio-pic-stanford", "Stanford studio", "2026", null, null, [1500, 2000], "editorial/studio-pic-stanford-480",
      { scale: "/artwork/editorial/studio-pic-stanford-480.webp", wall: { width: 22, height: 22 * (4 / 3) } }),
    work("DONTLOOK-sketch", "DONTLOOK (sketch)", "2026", "Oil on Paper", [5, 7], [1500, 2000], "grid/DONTLOOK-sketch-640",
      { scale: "/artwork/grid/DONTLOOK-sketch-640.webp" }),
    work("DONTLOOKATME", "DONTLOOK (weird fish)", "2026", "Oil on Canvas", [36, 48], [1399, 2000], "editorial/DONTLOOKATME-480"),
  ] },
  { id: "loose-strings", title: "loose strings", works: [
    work("heritage", "Heritage", "2024", "Oil on Linen Paper", [9, 12], [1526, 2000], "editorial/heritage-520"),
    work("genesis", "Genesis", "2023", null, [24, 36], [1443, 2178], "grid/genesis-640"),
    work("unravel", "Unravel", "2023", "Oil on Canvas", [24, 36], [1341, 2000], "grid/unravel-640"),
    work("fresh", "In Bloom", "2024", "Oil on Canvas", [24, 36], [1321, 2000], "grid/fresh-640"),
    work("rising", "Rising", "2024", "Oil on Board", [12, 24], [1027, 2000], "editorial/rising-640"),
  ] },
  { id: "girl", title: "girl", works: [
    work("handsoff", "Hands Off", "2023", "Oil on Linen Paper", [10, 10], [2000, 1984], "grid/handsoff-640"),
    work("blame", "Knife, Point", "2023", "Oil on Canvas", [24, 24], [2000, 1999], "grid/blame-640"),
    work("the-walls-we-build", "The Walls We Build", "2022", "Oil on Canvas", [48, 48], [1970, 2000], "grid/the-walls-we-build-640"),
    work("anubis-dream", "Anubis Dream", "2022", "Oil on Canvas", [16, 24], [1589, 2000], "grid/anubis-dream-640"),
  ] },
  { id: "liminal", title: "liminal", works: [
    work("inside-out", "Inside Out", "2022", "Graphite on Paper", [10, 10], [2880, 2880], "grid/inside-out-640"),
    work("wash", "Wash", "2022", "Oil on Canvas", [12, 12], [2880, 2880], "grid/wash-640"),
    work("oasis", "Oasis", "2021", "Oil on Canvas", [36, 48], [1500, 2000], "grid/oasis-640"),
    work("mirror-rorrim", "mirror:rorrim", "2022", "Graphite on Paper", [10, 10], [2000, 1933], "grid/mirror-rorrim-640"),
    work("reflection", "Reflection", "2021", "Oil on Linen Paper", [10, 10], [1996, 2000], "grid/reflection-640"),
  ] },
  // A salon hang: four columns, two rows.
  { id: "cats-sketches", title: "cats, sketches", salon: true, works: [
    work("roar", "Roar", "2023", "Oil on Canvas", [8, 10], [1612, 2000], "grid/roar-640"),
    work("cozy", "Cozy", "2022", "Sketchbook", [7, 5], [2000, 1457], "editorial/cozy-640"),
    work("boots", "Boots", "2021", "Acrylic on Canvas", [8, 10], [1521, 2000], "grid/boots-640"),
    work("pick", "Pick", "2020", "Graphite on Paper", [9, 12], [1506, 2000], "grid/pick-640"),
    work("gotcha", "Gotcha", "2020", "Graphite on Paper", [12, 9], [2000, 1500], "grid/gotcha-640"),
    work("cows", "Cows", "2020", "Acrylic on Canvas", [12, 12], [2000, 1988], "grid/cows-640"),
    work("still-life-egg", "Still Life: Egg", "2018", "Graphite on Paper", [9, 12], [1500, 2000], "grid/still-life-egg-640"),
    work("still-life", "Still Life", "2018", "Acrylic on Paper", [12, 9], [2000, 1416], "grid/still-life-640"),
  ] },
];

/** In the grid, but never hung on a wall. */
export const GRID_ONLY: Artwork[] = [
  work("bastion", "Bastion", "2024", "Oil on Canvas", [36, 48], [1572, 2000], "editorial/bastion-480",
    { gridSection: "loose-strings" }),
  work("red-poppies", "Red Poppies", "2024", null, null, [1500, 2000], "grid/red-poppies-640",
    { gridSection: "loose-strings", scale: "/artwork/grid/red-poppies-640.webp" }),
  work("from-within", "From Within", "2022", null, null, [1404, 2000], "grid/from-within-640",
    { gridSection: "girl", scale: "/artwork/grid/from-within-640.webp" }),
  work("am-i-i-am", "Am I - I Am", "2022", null, null, [1701, 2000], "grid/am-i-i-am-640",
    { gridSection: "liminal", scale: "/artwork/grid/am-i-i-am-640.webp" }),
  work("decay", "Decay", "2022", null, null, [1487, 2000], "grid/decay-640",
    { gridSection: "liminal", scale: "/artwork/grid/decay-640.webp" }),
  work("paint-palette", "Paint Palette", "2021", null, null, [1453, 2000], "grid/paint-palette-640",
    { gridSection: "cats-sketches", scale: "/artwork/grid/paint-palette-640.webp" }),
  work("headspace", "Headspace", "2023", null, null, [2000, 1452], "grid/headspace-640",
    { gridSection: "cats-sketches", scale: "/artwork/grid/headspace-640.webp" }),
  work("landscape", "Landscape at Sunset", "2023", null, null, [2000, 1978], "grid/landscape-640",
    { gridSection: "cats-sketches", scale: "/artwork/grid/landscape-640.webp" }),
];

export const ABOUT_PHOTO = {
  src: "/artwork/studio-pic.jpg",
  title: "home studio (basement closet)",
  year: "2024",
  medium: null,
  width: null,
  height: null,
};

export const WALL_WORKS = SECTIONS.flatMap((section) => section.works);

/** The grid's sections: each wall, then the grid-only works that join it. */
export const GRID_SECTIONS: Section[] = SECTIONS.map((section) => ({
  ...section,
  works: [...section.works, ...GRID_ONLY.filter((work) => work.gridSection === section.id)],
}));

export const GRID_WORKS = GRID_SECTIONS.flatMap((section) => section.works);

// ---- Physical scale on the wall

export const GAP_INCHES = 12;
export const SALON_GAP_INCHES = 5.5;
export const STOOL_INCHES = { width: 12, height: 20 };

export function wallSize(artwork: Artwork) {
  return artwork.wall ?? { width: artwork.width ?? 12, height: artwork.height ?? 16 };
}

/** Shared measurements for the CSS scale and the layout tests. */
export function wallBounds(sections: Section[]) {
  const widestRow = Math.max(1, ...sections.filter((section) => !section.salon).map((section) =>
    section.works.reduce((sum, work) => sum + wallSize(work).width, 0) + GAP_INCHES * (section.works.length - 1)));
  const tallest = Math.max(1, ...sections.flatMap((section) => section.works.map((work) => wallSize(work).height)));
  return { span: widestRow + STOOL_INCHES.width, tallest };
}

export function pixelsPerInch(sections: Section[], width: number, height: number) {
  const { span, tallest } = wallBounds(sections);
  const gutter = Math.max(52, Math.min(84, width * 0.06));
  return Math.max(1, Math.min(
    8,
    (width - gutter * 2 - 28) / span,
    Math.max(1, height - 280) / tallest,
  ));
}
