/** Files the AI writes in a reply: safe name, type and saving to the device. */
const TYPES: Record<string, string> = { txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json", html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml", xml: "application/xml" };

export function safeName(raw: string): string {
  const name = (raw.replace(/^["'`]+|["'`]+$/g, "").split(/[\\/]/).pop() || "")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>:"|?*]/g, "")
    .trim();
  if (!name || name === "." || name === "..") return "file.txt";
  if (name.length <= 100) return name;
  const ext = name.match(/\.[^.]{1,10}$/)?.[0] || "";
  return name.slice(0, 100 - ext.length) + ext;
}

export const extension = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

export function downloadFile(name: string, content: string) {
  const ext = extension(name);
  // The mark at the start lets Excel read accents in CSV files.
  const blob = new Blob([ext === "csv" ? "\ufeff" + content : content], { type: (TYPES[ext] || "application/octet-stream") + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
