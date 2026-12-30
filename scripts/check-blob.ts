import { randomUUID } from "node:crypto";
import { del } from "@vercel/blob";
import { saveFile, serveFile } from "../lib/files";

// Opt-in check for one deployment. Write only disposable, randomly named fixtures.
async function verify() {
  if (
    !process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.BLOB_CHECK_COMMIT !== process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_ENV !== "production"
  )
    return;

  for (const kind of ["image", "report"] as const) {
    const id = randomUUID();
    const data =
      kind === "image"
        ? await (
            await import("sharp")
          )
            .default({
              create: {
                width: 2,
                height: 2,
                channels: 3,
                background: "#ffffff",
              },
            })
            .webp()
            .toBuffer()
        : Buffer.from("%PDF-1.4\n% Synthetic storage test\n%%EOF");
    const path = await saveFile(kind, id, data);
    try {
      const response = await serveFile(kind, id);
      if (
        response.status !== 200 ||
        !Buffer.from(await response.arrayBuffer()).equals(data)
      )
        throw Error("File round trip failed");
      if (
        kind === "report" &&
        (!response.headers.get("Cache-Control")?.includes("no-store") ||
          !response.headers
            .get("Content-Disposition")
            ?.startsWith("attachment"))
      )
        throw Error("Report response headers are missing");
    } finally {
      await del(path);
    }
    console.log(
      "Blob check passed: private " + kind + " write, read and cleanup.",
    );
  }
}

verify().catch((error) => {
  console.error(
    "Blob verification failed.",
    error instanceof Error ? error.name : "Storage error",
  );
  process.exitCode = 1;
});
