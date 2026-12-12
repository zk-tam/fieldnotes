import { useState, useRef, useEffect } from "react";
import { get, set, del, keys, createStore } from "idb-keyval";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { books } from "./content";
const files: string[] = JSON.parse(process.env.NEXT_PUBLIC_BOOK_FILES ?? "[]");
type Access = {
  slug: string;
  sample: string;
  sampleRotation?: number;
  pages: number;
  embed?: string;
  selection?: string;
  links: [string, string][];
};
const access: Access[] = [
  {
    slug: "pyramid-principle",
    sample:
      "https://leeds-faculty.colorado.edu/dahe7472/Minto%201987%20Pyramid%20Principle%20Chap%201-4.pdf",
    pages: 40,
    sampleRotation: 90,
    links: [
      ["Author’s overview", "https://www.barbaraminto.com/textbook"],
      [
        "Pearson",
        "https://www.pearson.com/en-gb/subject-catalog/p/the-pyramid-principle/P200000015259/9781292763255",
      ],
    ],
  },
  {
    slug: "staff-engineers-path",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781098118709_A49444966/preview-9781098118709_A49444966.pdf",
    pages: 36,
    links: [
      [
        "O’Reilly",
        "https://www.oreilly.com/library/view/the-staff-engineers/9781098118723/",
      ],
    ],
  },
  {
    slug: "good-strategy-bad-strategy",
    sample:
      "https://profilebooks.com/wp-content/uploads/wpallimport/files/PDFs/9781847657466_preview.pdf",
    pages: 17,
    links: [
      [
        "Publisher",
        "https://www.penguinrandomhouse.com/books/208668/good-strategy-bad-strategy-by-richard-rumelt/",
      ],
    ],
  },
  {
    slug: "software-engineers-guidebook",
    sample: "https://pragmaticurl.com/book-sample",
    embed:
      "https://drive.google.com/file/d/1zi5ovnup4gjYlQOoN5WP-W68BlMq0tQS/preview",
    pages: 21,
    links: [["Buy PDF", "https://gergelyorosz.gumroad.com/l/engguidebook"]],
  },
  {
    slug: "designing-data-intensive-applications",
    selection:
      "https://www.scylladb.com/wp-content/uploads/ScyllaDB-Designing-Data-Intensive-Applications.pdf",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781491903117_A29629813/preview-9781491903117_A29629813.pdf",
    pages: 62,
    links: [["PDF editions", "https://dataintensive.net/buy.html"]],
  },
  {
    slug: "engineering-executives-primer",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781098149451_A49445116/preview-9781098149451_A49445116.pdf",
    pages: 37,
    links: [
      ["Author’s drafts", "https://lethain.com/tags/executive/"],
      [
        "O’Reilly",
        "https://www.oreilly.com/library/view/the-engineering-executives/9781098149475/",
      ],
    ],
  },
  {
    slug: "thinking-in-systems",
    sample:
      "https://www.iseesystems.com/store/books/thinking-in-systems/preview.pdf",
    pages: 10,
    links: [
      [
        "Publisher",
        "https://www.chelseagreen.com/product/thinking-in-systems/",
      ],
      [
        "Google Books",
        "https://books.google.com/books?id=CpbLAgAAQBAJ&printsec=frontcover",
      ],
    ],
  },
  {
    slug: "trading-and-exchanges",
    sample:
      "https://api.pageplace.de/preview/DT0400.9780199726547_A24395270/preview-9780199726547_A24395270.pdf",
    pages: 66,
    links: [["Oxford Academic", "https://academic.oup.com/book/52292"]],
  },
];
const catalog = access.map((book) => {
  const full = files.includes(book.slug + ".pdf");
  const selected =
    !full && book.selection && files.includes(book.slug + "-chapters.pdf");
  const filename = full
    ? book.slug + ".pdf"
    : selected
      ? book.slug + "-chapters.pdf"
      : book.slug + "-preview.pdf";
  const pdf = files.includes(filename) ? "/books/" + filename : undefined;
  const showChapters = selected || (!pdf && book.selection);
  const label = full
    ? "Read book"
    : showChapters
      ? (pdf ? "Read chapters 3, 5 & 8" : "Online chapters 3, 5 & 8") +
        " · 145 pages"
      : (pdf ? "Read sample · " : "Online sample · ") + book.pages + " pages";
  return { ...book, full, pdf, label, showChapters };
});
export const fullCount = catalog.filter((item) => item.full).length;
export const sampleCount = catalog.filter(
  (item) => item.pdf && !item.full,
).length;
let db: ReturnType<typeof createStore> | undefined;
const store = () => (db ??= createStore("fieldnotes-pdfs", "copies"));
export function useCopies() {
  const [copies, setCopies] = useState<IDBValidKey[] | null>();
  useEffect(() => {
    let active = true;
    (async () => keys(store()))()
      .then((ids) => {
        if (active) setCopies(ids);
      })
      .catch(() => {
        if (active) setCopies(null);
      });
    return () => {
      active = false;
    };
  }, []);
  return { copies, setCopies };
}

async function openPDF(file: Blob, signal: AbortSignal) {
  const [pdf, data] = await Promise.all([
    import("pdfjs-dist"),
    file.arrayBuffer(),
  ]);
  signal.throwIfAborted();
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs?v=" + pdf.version;
  const task = pdf.getDocument({
    data,
    wasmUrl: new URL("./wasm/", document.baseURI).href,
    standardFontDataUrl: new URL("./standard_fonts/", document.baseURI).href,
    useSystemFonts: true,
  });
  const destroy = () => {
    void task.destroy().catch(() => {});
  };
  signal.addEventListener("abort", destroy, { once: true });
  try {
    return await task.promise;
  } catch (error) {
    signal.removeEventListener("abort", destroy);
    destroy();
    throw error;
  }
}
function Reader({
  doc,
  id,
  rotation = 0,
}: {
  doc: PDFDocumentProxy;
  id: string;
  rotation?: number;
}) {
  const [page, go] = useState(() => {
    try {
      return Math.min(
        doc.numPages,
        Math.max(1, Math.trunc(Number(localStorage.getItem(id))) || 1),
      );
    } catch {
      return 1;
    }
  });
  const [zoom, scale] = useState(1),
    [width, resize] = useState(0),
    [error, fail] = useState(false);
  const viewport = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const box = viewport.current!;
    const observer = new ResizeObserver(() => resize(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!width) return;
    const canvas = paper.current!;
    let stop = false,
      cancel = () => {};
    fail(false);
    const draw = async () => {
      const p = await doc.getPage(page);
      if (stop) return;
      const w = Math.min(width, 880) * zoom;
      const angle = (p.rotate + rotation) % 360;
      const ratio = w / p.getViewport({ scale: 1, rotation: angle }).width;
      const view = p.getViewport({ scale: ratio, rotation: angle });
      const factor = Math.min(
        devicePixelRatio || 1,
        2,
        Math.sqrt(8000000 / (view.width * view.height)),
      );
      canvas.width = Math.floor(view.width * factor);
      canvas.height = Math.floor(view.height * factor);
      canvas.style.width = w + "px";
      canvas.style.height = view.height + "px";
      viewport.current?.scrollTo(0, 0);
      const render = p.render({
        canvas,
        viewport: p.getViewport({ scale: ratio * factor, rotation: angle }),
      });
      cancel = () => render.cancel();
      await render.promise;
      if (!stop) {
        try {
          localStorage.setItem(id, String(page));
        } catch {}
      }
    };
    draw().catch(() => {
      if (!stop) fail(true);
    });
    return () => {
      stop = true;
      cancel();
    };
  }, [doc, page, width, zoom, id, rotation]);
  useEffect(() => {
    function nav(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.target instanceof HTMLInputElement ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
      if (e.key === "ArrowLeft") go((p) => Math.max(1, p - 1));
      if (e.key === "ArrowRight") go((p) => Math.min(doc.numPages, p + 1));
    }
    window.addEventListener("keydown", nav);
    return () => window.removeEventListener("keydown", nav);
  }, [doc]);
  return (
    <>
      <div ref={viewport} className="min-h-0 overflow-auto bg-neutral-100">
        {error && (
          <p role="alert" className="p-6">
            This page couldn’t be rendered. Try another page or open the
            original file in your device’s PDF reader.
          </p>
        )}
        <canvas
          hidden={error}
          className="block mx-auto max-w-none bg-white"
          aria-label={"Page " + page}
          ref={paper}
        />
      </div>
      <div className="controls flex items-center justify-center gap-1 border-t p-1">
        <Button
          variant="ghost"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          Prev
        </Button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (e.currentTarget.elements[0] as HTMLInputElement).blur();
          }}
          className="whitespace-nowrap text-sm"
        >
          <input
            type="number"
            aria-label="Go to page"
            key={page}
            min={1}
            max={doc.numPages}
            defaultValue={page}
            onBlur={(e) => {
              const v = Number(e.target.value);
              if (Number.isInteger(v) && v >= 1 && v <= doc.numPages) go(v);
              else e.target.value = String(page);
            }}
            className="border w-13 text-center text-base rounded-md py-2"
          />{" "}
          / {doc.numPages}
        </form>
        <Button
          variant="ghost"
          disabled={page >= doc.numPages}
          onClick={() => go(page + 1)}
        >
          Next
        </Button>
        <Button
          variant="ghost"
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => scale(zoom - 0.5)}
        >
          −
        </Button>
        <Button
          variant="ghost"
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => scale(zoom + 0.5)}
        >
          +
        </Button>
      </div>
    </>
  );
}
export function BookAccess({
  i,
  copies,
  setCopies,
}: { i: number } & ReturnType<typeof useCopies>) {
  const {
      pdf: included,
      full,
      embed,
      sample,
      sampleRotation,
      label,
      links,
      showChapters,
      selection,
      slug,
    } = catalog[i],
    external = selection ?? embed ?? sample,
    position = full ? ":book" : showChapters ? ":chapters" : ":sample",
    title = books[i][0],
    id = "fieldnotes:page:" + title;
  const saved = copies?.includes(title);
  const request = useRef<AbortController | null>(null);
  const [mode, open] = useState<"" | "local" | "included" | "online">(""),
    [message, tell] = useState(""),
    [busy, wait] = useState(false);
  const [doc, show] = useState<PDFDocumentProxy | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const readerTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function read(source: "included" | "local", file?: File) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    wait(true);
    tell("");
    try {
      let blob: Blob | undefined;
      if (source === "included" && included) {
        const response = await fetch(included, { signal });
        if (!response.ok) throw new Error("Preview missing");
        blob = await response.blob();
      } else {
        blob = file ?? (await get<Blob>(title, store()));
      }
      if (!blob) {
        setCopies((ids) => ids?.filter((key) => key !== title) ?? null);
        tell("Choose the file again.");
        return;
      }
      const pdf = await openPDF(blob, signal);
      signal.throwIfAborted();
      if (file) {
        try {
          await set(title, file, store());
          setCopies((ids) => [...(ids ?? []), title]);
        } catch {
          tell(
            "This PDF is open for this session only. Device storage is unavailable or full.",
          );
        }
      }
      if (!signal.aborted) {
        show(pdf);
        open(source);
      }
    } catch {
      if (!signal.aborted) {
        controller.abort();
        tell(
          source === "included"
            ? "Couldn’t render this PDF. Try opening the PDF directly."
            : "Couldn’t open that file. Choose a valid, unlocked PDF.",
        );
      }
    } finally {
      if (request.current === controller) wait(false);
    }
  }
  async function remove() {
    if (
      !confirm(
        "Remove the saved copy from this browser? Your original file will stay on your device.",
      )
    )
      return;
    try {
      await del(title, store());
      setCopies((ids) => ids?.filter((key) => key !== title) ?? null);
      tell("");
      localStorage.removeItem(id);
    } catch {
      tell("Couldn’t clear all saved data. Check your browser settings.");
    }
  }
  return (
    <div className="book-actions">
      <button
        className="primary-reading"
        disabled={busy}
        onClick={() => {
          if (included) void read("included");
          else {
            tell("");
            open("online");
          }
        }}
      >
        {label}
      </button>
      {included && message && (
        <a href={included} target="_blank" rel="noopener noreferrer">
          Open PDF directly
        </a>
      )}
      {saved && (
        <button disabled={busy} onClick={() => read("local")}>
          Read PDF
        </button>
      )}
      {showChapters && (
        <a
          href={
            files.includes(slug + "-preview.pdf")
              ? "/books/" + slug + "-preview.pdf"
              : sample
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Opening sample
        </a>
      )}
      {links.map(([label, url]) => (
        <a key={label} target="_blank" rel="noopener noreferrer" href={url}>
          {label}
        </a>
      ))}
      <input
        ref={input}
        hidden
        aria-label={"Choose PDF for " + title}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void read("local", f);
        }}
      />
      {saved ? (
        <button onClick={remove} disabled={busy}>
          Remove copy
        </button>
      ) : (
        !full && (
          <button
            disabled={busy || copies === undefined}
            onClick={() => input.current?.click()}
            className="text-muted-foreground"
            aria-label={"Add my copy of " + title}
          >
            Add my copy
          </button>
        )
      )}
      {(busy || message) && (
        <span role="status" className="w-full">
          {busy ? "Opening…" : message}
        </span>
      )}
      <Dialog
        open={!!mode}
        onOpenChange={(v) => {
          if (!v) {
            request.current?.abort();
            open("");
            show(null);
          }
        }}
      >
        <DialogContent
          className="reader"
          onOpenAutoFocus={(event) => {
            // Avoid focusing the page input and opening the mobile keyboard.
            event.preventDefault();
            readerTitle.current?.focus({ preventScroll: true });
          }}
        >
          <div className="px-4 py-3 pr-14">
            <DialogTitle
              tabIndex={-1}
              ref={readerTitle}
              className="text-base leading-6 outline-none"
            >
              {title}
            </DialogTitle>
            <DialogDescription>
              {mode === "local" ? (
                message || "Your copy · Saved on this device"
              ) : (
                <>
                  {mode === "online"
                    ? "Online · "
                    : full
                      ? "Full book · "
                      : showChapters
                        ? "Selected chapters · "
                        : "Sample · "}
                  <a
                    className="underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={included ?? selection ?? sample}
                  >
                    Open in browser
                  </a>
                </>
              )}
            </DialogDescription>
          </div>
          {mode === "online" && external && (
            <iframe
              className="w-full h-full"
              title={title + " · " + label}
              referrerPolicy="no-referrer"
              src={external}
            />
          )}
          {doc && (
            <Reader
              id={mode === "included" ? id + position : id}
              doc={doc}
              rotation={
                mode === "included" && !full && !showChapters
                  ? sampleRotation
                  : 0
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
