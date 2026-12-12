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
import { access } from "./readings";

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
            This page couldn’t be rendered. Try another page or reopen the book.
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
  const [doc, show] = useState<PDFDocumentProxy | null>(null);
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
