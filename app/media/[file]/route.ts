import { firebase, demo } from "../../../lib/storage";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (demo || !/^([0-9a-f-]{36})\.webp$/.test(file))
    return new Response(null, { status: 404 });
  const bucket = (await import("firebase-admin/storage"))
    .getStorage(await firebase())
    .bucket();
  const [img] = await bucket.file("published/" + file).download();
  return new Response(new Uint8Array(img), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public,max-age=86400",
    },
  });
}
