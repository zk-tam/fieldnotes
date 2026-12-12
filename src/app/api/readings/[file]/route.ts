import { access } from "@/readings";

// Large scans can take over a minute on the source server.
export const maxDuration = 200;

// Only these public excerpts are available through the reader. Never accept a
// client-supplied URL, forward credentials or look up files on the local disk.
const sources = new Map<string, string>();
for (const { slug, sample, selection } of access) {
  sources.set(slug + "-preview.pdf", sample);
  if (selection) sources.set(slug + "-chapters.pdf", selection);
}

export async function GET(
  request: Request,
  context: RouteContext<"/api/readings/[file]">,
) {
  const { file } = await context.params;
  const url = sources.get(file);
  if (!url) return new Response(null, { status: 404 });

  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(180_000)]),
    });
    const type = response.headers.get("content-type")?.split(";")[0];
    if (
      response.status !== 200 ||
      !response.body ||
      (type !== "application/pdf" && type !== "application/octet-stream")
    ) {
      await response.body?.cancel();
      return new Response(null, { status: 502 });
    }

    // Stream large chapter selections and discard upstream attachment headers.
    return new Response(response.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=3600",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
