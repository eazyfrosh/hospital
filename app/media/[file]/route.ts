import { z } from "zod";
import { demo } from "../../../lib/storage";
import { serveFile } from "../../../lib/files";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const id = file.slice(0, -5);
  if (demo || !file.endsWith(".webp") || !z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  try {
    return await serveFile("image", id);
  } catch {
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
