import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
} from "react";
import { useReaderGestures } from "./reader-gestures";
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
import { access } from "./readings";

type Prepared = { root: string; numPages: number };
type Reading = PDFDocumentProxy | Prepared;
const prepared: Record<string, Prepared> = JSON.parse(
  process.env.NEXT_PUBLIC_READING_CACHE ?? "{}",
);

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

const files: string[] = JSON.parse(process.env.NEXT_PUBLIC_BOOK_FILES ?? "[]");
type Edition = "sample" | "chapters" | "book";
type Mode = Edition | "local";

function readingPath(slug: string, edition: Edition) {
  const suffix = { book: "", chapters: "-chapters", sample: "-preview" };
  const name = slug + suffix[edition] + ".pdf";
  return (files.includes(name) ? "/books/" : "/api/readings/") + name;
}

const catalog = access.map((book) => {
  const full = files.includes(book.slug + ".pdf");
  const edition: Edition = full
    ? "book"
    : book.selection &&
        (files.includes(book.slug + "-chapters.pdf") ||
          !files.includes(book.slug + "-preview.pdf"))
      ? "chapters"
      : "sample";
  const bundled = readingPath(book.slug, edition).startsWith("/books/");
  const label = full
    ? "Read book"
    : edition === "chapters"
      ? "Read chapters 3, 5 & 8 · 145 pages"
      : "Read sample · " + book.pages + " pages";
  return { ...book, full, edition, bundled, label };
});
export const fullCount = catalog.filter((item) => item.full).length;
export const sampleCount = catalog.filter(
  (item) => item.bundled && !item.full,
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
  doc: Reading;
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
  const [retry, refresh] = useState(0);
  const [width, resize] = useState(0);
  const [error, fail] = useState(false);
  const [loading, setLoading] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const turn = useCallback(
    (delta: number) => {
      go((current) => Math.max(1, Math.min(doc.numPages, current + delta)));
    },
    [doc],
  );
  const { zoom, stepZoom } = useReaderGestures(viewport, page, turn);

  // Page images scale directly in CSS. PDF.js only needs a higher resolution
  // canvas once the gesture has finished, never on every touchmove.
  const renderWidth = "root" in doc ? 1 : Math.min(width, 880) * zoom;
  useLayoutEffect(() => {
    if ("root" in doc) return;
    const box = viewport.current!;
    const measure = () => resize(box.clientWidth);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(box);
    return () => observer.disconnect();
  }, [doc]);

  useLayoutEffect(() => {
    if (!renderWidth) return;
    const box = viewport.current!,
      host = sheet.current!;
    let stopped = false,
      cancel = () => {};
    fail(false);
    const indicator = window.setTimeout(() => setLoading(true), 240);
    async function prepare() {
      if ("root" in doc) {
        const image = new Image();
        image.alt = "Page " + page;
        image.draggable = false;
        image.src = doc.root + "/" + page + ".webp";
        cancel = () => image.removeAttribute("src");
        await image.decode();
        return image;
      }
      const p = await doc.getPage(page);
      if (stopped) return;
      const angle = (p.rotate + rotation) % 360;
      const base = p.getViewport({ scale: 1, rotation: angle });
      const scale = Math.min(
        (renderWidth / base.width) * Math.min(devicePixelRatio || 1, 2),
        Math.sqrt(8000000 / (base.width * base.height)),
      );
      const view = p.getViewport({ scale, rotation: angle });
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-label", "Page " + page);
      canvas.width = Math.floor(view.width);
      canvas.height = Math.floor(view.height);
      const render = p.render({ canvas, viewport: view });
      cancel = () => render.cancel();
      await render.promise;
      return canvas;
    }
    prepare()
      .then((next) => {
        if (stopped || !next) return;
        // Swap only fully rendered pages, preserving the focal point on zoom.
        const changed = host.dataset.page !== String(page);
        host.replaceChildren(next);
        cancel = () => {};
        host.dataset.page = String(page);
        if (changed) box.scrollTo(0, 0);
        remember(id, String(page));
      })
      .catch(() => {
        if (!stopped) fail(true);
      })
      .finally(() => {
        window.clearTimeout(indicator);
        if (!stopped) setLoading(false);
      });
    return () => {
      stopped = true;
      window.clearTimeout(indicator);
      cancel();
    };
  }, [doc, id, page, renderWidth, retry, rotation]);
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
      if (e.key === "ArrowLeft") turn(-1);
      if (e.key === "ArrowRight") turn(1);
    }
    window.addEventListener("keydown", nav);
    return () => window.removeEventListener("keydown", nav);
  }, [turn]);
  return (
    <>
      <div className="relative min-h-0 bg-neutral-100">
        <div
          ref={viewport}
          tabIndex={0}
          role="region"
          aria-label="Reading area"
          aria-description="Swipe or tap either edge to turn pages. Double-tap or pinch to zoom. Drag to pan when zoomed."
          aria-busy={loading}
          data-zoomed={zoom > 1}
          className="reader-viewport absolute inset-0 overflow-auto"
        >
          <div ref={sheet} className="reader-sheet" />
        </div>
        {loading && !error && (
          <span
            role="status"
            className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-2 text-sm text-white pointer-events-none"
          >
            Loading page {page}…
          </span>
        )}
        {error && (
          <div
            role="alert"
            className="absolute inset-x-0 top-0 bg-white p-4 text-center shadow-sm"
          >
            Couldn’t load page {page}.{" "}
            <button
              className="underline p-2"
              onClick={() => refresh((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        )}
      </div>
      <div className="controls flex items-center justify-center gap-1 border-t p-1">
        <Button variant="ghost" disabled={page <= 1} onClick={() => turn(-1)}>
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
          onClick={() => turn(1)}
        >
          Next
        </Button>
        <Button
          variant="ghost"
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => stepZoom(-1)}
        >
          −
        </Button>
        <Button
          variant="ghost"
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => stepZoom(1)}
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
  const { full, edition, bundled, sampleRotation, label, links, slug } =
    catalog[i];
  const title = books[i][0];
  const id = "fieldnotes:page:" + title;
  const saved = copies?.includes(title);
  const request = useRef<AbortController | null>(null);
  const [mode, open] = useState<Mode | "">(""),
    [message, tell] = useState(""),
    [busy, wait] = useState(false);
  const [received, setReceived] = useState(0);
  const [doc, show] = useState<Reading | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const readerTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function read(source: Mode, file?: File) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setReceived(0);
    wait(true);
    tell("");
    if (source !== "local") open(source);
    try {
      let blob: Blob | undefined;
      if (source !== "local") {
        const path = readingPath(slug, source);
        const edition = prepared[path.slice("/api/readings/".length)];
        if (path.startsWith("/api/") && edition) {
          show(edition);
          return;
        }
        const response = await fetch(path, { signal });
        if (!response.ok || !response.body) throw new Error("PDF unavailable");
        if (path.startsWith("/api/")) {
          let bytes = 0;
          const progress = new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, stream) {
              bytes += chunk.byteLength;
              if (!signal.aborted) setReceived(Math.floor(bytes / 100000));
              stream.enqueue(chunk);
            },
          });
          blob = await new Response(response.body.pipeThrough(progress)).blob();
        } else {
          blob = await response.blob();
        }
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
          source !== "local"
            ? "Couldn’t load this PDF. Check your connection or try again later."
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
        onClick={() => read(edition)}
      >
        {label}
        {!bundled && " · online"}
      </button>
      {saved && (
        <button disabled={busy} onClick={() => read("local")}>
          Read PDF
        </button>
      )}
      {edition === "chapters" && (
        <button disabled={busy} onClick={() => read("sample")}>
          Opening sample
        </button>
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
      {!mode && (busy || message) && (
        <span role="status" className="w-full">
          {busy ? "Opening…" : message}
        </span>
      )}
      <Dialog
        open={!!mode}
        onOpenChange={(v) => {
          if (!v) {
            request.current?.abort();
            wait(false);
            tell("");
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
              {mode === "local"
                ? message || "Your copy · Saved on this device"
                : mode === "book"
                  ? "Full book"
                  : mode === "chapters"
                    ? "Selected chapters"
                    : "Sample"}
            </DialogDescription>
          </div>
          {busy && (
            <p className="place-self-center" role="status">
              Opening PDF…
              {received > 0 && " " + (received / 10).toFixed(1) + " MB"}
            </p>
          )}
          {!busy && message && mode && mode !== "local" && (
            <div className="place-self-center text-center px-6">
              <p role="alert">{message}</p>
              <Button className="mt-4" onClick={() => read(mode)}>
                Try again
              </Button>
            </div>
          )}
          {doc && (
            <Reader
              id={mode === "local" ? id : id + ":" + mode}
              doc={doc}
              rotation={mode === "sample" ? sampleRotation : 0}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
