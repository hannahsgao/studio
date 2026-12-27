# hannah-studio

The site served at [hannahgao.studio](https://hannahgao.studio): about, a gallery of paintings, sketchbooks, and writing.

## Add a painting

1. Put the full image in `public/artwork/` and `.webp` previews in `public/artwork/grid/` and `public/artwork/editorial/`.
2. Add a `work(...)` entry to a section in `SECTIONS` in `app/artworks.ts`. Sizes are in inches;
   pass `null` to hide them. Order in `SECTIONS` is the order on the wall and in the grid.
   Works that belong in the grid but not on the wall go in `GRID_ONLY`, with `gridSection` naming
   the section they join at the end of in the grid.
3. Push `main`; Cloudflare deploys it.

On a laptop, the gallery hangs each section at true scale beside a 20-inch stool. Scroll, the arrow keys,
or the bars at the lower right move between walls; click a painting to focus it. **grid** switches to a
plain grid. Phones get one justified grid of every work, uncropped; tap a work to see it alone.

## Work locally

```bash
npm install
npm run dev   # http://localhost:3000
npm test      # build, then render-and-assert tests
```

Requires Node.js 22.13 or newer.

## Sketchbooks on touch screens

The separately published `/sketchbook/` reader supplies the scans, zoom, and book data.
The site uses `public/sketchbooks/touch.html` to load that reader with touch-specific
page turns and thumbnail scrolling. When upgrading the reader, match the three import
map keys to the versioned imports in its `viewer.js`. Check a horizontal turn and
thumbnail drag in mobile Safari after publishing.
