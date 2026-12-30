import { get, put } from "@vercel/blob";
import { z } from "zod";

type Kind = "image" | "report";
function location(kind: Kind, id: string) {
  z.uuid().parse(id);
  return kind === "image"
    ? { path: "published/" + id + ".webp", type: "image/webp" }
    : { path: "reports/" + id + ".pdf", type: "application/pdf" };
}

export async function saveFile(kind: Kind, id: string, bytes: Buffer) {
  const { path, type } = location(kind, id);
  await put(path, bytes, {
    access: "private",
    contentType: type,
    addRandomSuffix: false,
    allowOverwrite: false,
  });
  return path;
}

// The caller must check report access against the current session and entry.
// Only return file content, never a storage credential or the underlying URL.
export async function serveFile(kind: Kind, id: string) {
  const { path, type } = location(kind, id);
  const result = await get(path, { access: "private" });
  if (!result || result.statusCode !== 200)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  return new Response(result.stream, {
    headers: {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      ...(kind === "report"
        ? {
            "Content-Disposition": 'attachment; filename="report.pdf"',
            "Cache-Control": "private, no-store",
            "X-Robots-Tag": "noindex, nofollow",
          }
        : { "Cache-Control": "public, max-age=86400" }),
    },
  });
}
