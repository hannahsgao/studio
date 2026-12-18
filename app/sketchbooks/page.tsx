import { VolumeLibrary } from "./volume-library";
import { libraryBookmark } from "./book";
import "./volume-library.css";

export const metadata = {
  title: "hannah gao ✶ | sketchbooks",
  robots: { index: false, follow: false },
};

export default async function SketchbooksPage({ searchParams }: {
  searchParams: Promise<{ book?: string; page?: string }>;
}) {
  const { book, page } = await searchParams;
  return <VolumeLibrary initial={libraryBookmark(book, page)} />;
}
