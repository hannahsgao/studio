import volumes from "./volumes.json";

export { volumes };
export type Volume = keyof typeof volumes;
export type Bookmark = { book: Volume; page: number };
export const bookIds: Volume[] = ["minimole", "s2", "s1"];

export function readerUrl({ book, page }: Bookmark, path = "/sketchbook/") {
  const query = book === "minimole" ? "" : `?book=${book}`;
  return `${path}${query}#page=${page}`;
}

export function validBookmark(value: unknown): value is Bookmark {
  if (!value || typeof value !== "object" || !("book" in value) || !("page" in value)) return false;
  const { book, page } = value;
  return bookIds.includes(book as Volume) && typeof page === "number" &&
    Number.isInteger(page) && page >= 1 && page <= volumes[book as Volume].pages;
}

export function libraryUrl(place: Bookmark | null = null) {
  return place ? `/sketchbooks?book=${place.book}&page=${place.page}` : "/sketchbooks";
}

export function libraryBookmark(book: string | null | undefined, page: string | null | undefined): Bookmark | null {
  if (!bookIds.includes(book as Volume)) return null;
  const place = { book, page: Number(page) };
  return validBookmark(place) ? place : { book: book as Volume, page: 2 };
}
