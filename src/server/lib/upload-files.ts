import { env } from "../env";
import { fail } from "./http";
import { putObject } from "./storage";

/** Files an admin sends with a form: what's accepted, and where they're kept. Used by papers and flashcards. */

const MAX_TOTAL_BYTES = 40 * 1024 * 1024;
const ACCEPTED = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
]);

const BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", txt: "text/plain",
};

/** Browsers sometimes send DOCX/TXT with an empty or generic type; fall back to the extension. */
function mimeOf(f: File) {
  const t = f.type.split(";")[0].trim();
  if (t && t !== "application/octet-stream") return t;
  return BY_EXT[f.name.split(".").pop()?.toLowerCase() ?? ""] ?? t;
}

/** Rejects files the readers can't take, with a message the admin can act on. */
export function checkFiles(files: File[]) {
  if (!files.length) fail(422, "Add at least one file");
  let total = 0;
  for (const f of files) {
    total += f.size;
    if (/heic|heif/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) fail(422, `${f.name}: iPhone HEIC photos aren't supported. Set the camera to "Most Compatible" or export as JPG.`);
    if (!ACCEPTED.has(mimeOf(f))) fail(422, `${f.name}: use PDF, DOCX, TXT, JPG or PNG`);
    if (env.extractor === "local" && mimeOf(f).startsWith("image/")) fail(422, `${f.name}: photos need AI reading. Add ANTHROPIC_API_KEY to .env.local, or upload the typed DOCX/PDF.`);
  }
  if (total > MAX_TOTAL_BYTES) fail(422, "Uploads are limited to 40 MB in total");
}

/** Saves files to the private uploads bucket under one folder per upload. */
export async function store(uploadId: string, files: File[], prefix: string) {
  return Promise.all(
    files.map(async (f, i) => {
      const safe = f.name.replace(/[^\w.\-]+/g, "_");
      const path = `${uploadId}/${prefix}-${String(i + 1).padStart(2, "0")}-${safe}`;
      await putObject(env.STORAGE_BUCKET_UPLOADS, path, await f.arrayBuffer(), mimeOf(f));
      return { path, mime: mimeOf(f), name: f.name };
    }),
  );
}

/** The "files" of a multipart form, in order. */
export function formFiles(body: Record<string, unknown>): File[] {
  const raw = body["files"] ?? body["files[]"];
  return (Array.isArray(raw) ? raw : [raw]).filter((f): f is File => f instanceof File);
}
