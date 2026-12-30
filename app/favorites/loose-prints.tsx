"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { sheets, type Favorite } from "./prints";

const prints = sheets.flat();
const path = "/about/favorites/";

export function LoosePrints() {
  const [selected, setSelected] = useState<Favorite | null>(null);

  return (
    <>
      <div className="loose-prints">
        {sheets.map(sheet => (
          <div className="print-sheet" key={sheet[0].file}>
            {sheet.map(print => {
              const [x, y, width, angle, layer] = print.placement;
              const src = path + print.file;
              return (
                <button
                  key={print.file}
                  type="button"
                  className="loose-print"
                  aria-haspopup="dialog"
                  style={{
                    left: x / 5 + "%", top: y / 5 + "%", width: width / 5 + "%",
                    "--angle": angle + "deg", "--layer": layer,
                  } as CSSProperties}
                  onClick={() => setSelected(print)}
                >
                  <img
                    src={src}
                    srcSet={`${path}small/${print.file} 1x, ${src} 2x`}
                    alt={print.name}
                    width={print.width}
                    height={print.height}
                    loading={print === prints[0] ? "eager" : "lazy"}
                    decoding="async"
                  />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {selected && <PrintViewer initial={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function PrintViewer({ initial, onClose }: { initial: Favorite; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(() => prints.indexOf(initial));
  const { file, name, width, height, source } = prints[index];
  const selfTitled = source?.title.toLowerCase() === name.toLowerCase();

  useLayoutEffect(() => { dialog.current?.showModal(); }, []);

  function step(direction: number) {
    setIndex(i => (i + direction + prints.length) % prints.length);
  }

  return (
    <dialog
      className="print-viewer"
      ref={dialog}
      aria-label="Print detail"
      onClose={onClose}
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft") step(-1);
        if (event.key === "ArrowRight") step(1);
      }}
    >
      <button type="button" className="print-close" aria-label="Close print"
        onClick={() => dialog.current?.close()}>×</button>
      <button type="button" className="print-prev" aria-label="Previous print"
        onClick={() => step(-1)}>‹</button>
      <figure style={{ "--ratio": width / height } as CSSProperties}>
        <img key={file} src={path + file} width={width} height={height} alt="" onClick={() => dialog.current?.close()} />
        <figcaption aria-live="polite" aria-atomic="true">
          {!selfTitled && name}
          {source && (
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {selfTitled ? name : source.title}
            </a>
          )}
          {source?.credit && (
            <a href={source.credit.url} target="_blank" rel="noopener noreferrer">{source.credit.text}</a>
          )}
        </figcaption>
      </figure>
      <button type="button" className="print-next" aria-label="Next print"
        onClick={() => step(1)}>›</button>
    </dialog>
  );
}
