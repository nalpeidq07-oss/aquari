import { uid } from "./store";
import type { Attachment } from "./data";
import { blobToDataURL, puter } from "./ai";

export const ACCEPT = "image/*,.pdf,.txt,.md,.csv,.docx";

export function kindOf(f: { name: string; type?: string }): Attachment["kind"] {
  const n = f.name.toLowerCase();
  if ((f.type || "").startsWith("image/")) return "image";
  if (n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".docx")) return "doc";
  if (n.endsWith(".csv")) return "sheet";
  return "text";
}
export const kindLabel = (k: Attachment["kind"]) => ({ image: "Image", pdf: "PDF", doc: "Document", sheet: "Spreadsheet", text: "Document" })[k];

async function downscale(file: File, max = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    if (scale === 1 && file.size < 600_000) return await blobToDataURL(file);
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function unzipEntry(buf: ArrayBuffer, name: string): Promise<Uint8Array | null> {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return null;
  const count = dv.getUint16(e + 10, true);
  let off = dv.getUint32(e + 16, true);
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const csize = dv.getUint32(off + 20, true);
    const nlen = dv.getUint16(off + 28, true);
    const elen = dv.getUint16(off + 30, true);
    const clen = dv.getUint16(off + 32, true);
    const lho = dv.getUint32(off + 42, true);
    const fname = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nlen));
    if (fname === name) {
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      const data = u8.subarray(start, start + csize);
      if (method === 0) return data;
      const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    off += 46 + nlen + elen + clen;
  }
  return null;
}

async function docxText(file: File): Promise<string> {
  const xml = await unzipEntry(await file.arrayBuffer(), "word/document.xml");
  if (!xml) return "";
  return new TextDecoder()
    .decode(xml)
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Reads a picked file into an Attachment. `onProgress` drives the progress ring on the chip. */
export async function processFile(file: File, onProgress: (a: Partial<Attachment>) => void): Promise<Attachment> {
  const kind = kindOf(file);
  const base: Attachment = { id: uid("a"), name: file.name, kind, mime: file.type, size: file.size };
  onProgress({ progress: 0.1 });
  if (kind === "image") {
    base.url = await downscale(file);
  } else if (kind === "pdf") {
    // PDFs are uploaded to the user's Puter storage; the model reads them through { type: "file", puter_path }.
    try {
      onProgress({ progress: 0.35 });
      const item = await puter().fs.write(file.name, file, { dedupeName: true, createMissingParents: true });
      base.puterPath = item?.path;
    } catch {
      base.text = "";
    }
  } else if (kind === "doc") {
    base.text = (await docxText(file)).slice(0, 120_000);
  } else {
    base.text = (await file.text()).slice(0, 120_000);
  }
  onProgress({ progress: 1 });
  return base;
}
