const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY = 86400000;

export type Group = "Pinned" | "Today" | "Yesterday" | "Previous 7 days" | "Previous 30 days" | "Older";
export const GROUP_ORDER: Group[] = ["Pinned", "Today", "Yesterday", "Previous 7 days", "Previous 30 days", "Older"];

export function groupOf(ts: number, now = Date.now()): Group {
  const diff = startOfDay(new Date(now)) - startOfDay(new Date(ts));
  if (diff <= 0) return "Today";
  if (diff <= DAY) return "Yesterday";
  if (diff <= 7 * DAY) return "Previous 7 days";
  if (diff <= 30 * DAY) return "Previous 30 days";
  return "Older";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const shortDate = (ts: number) => {
  const d = new Date(ts);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
};
export const longDate = (ts: number) => {
  const d = new Date(ts);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};
export const clock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export function stamp(ts: number) {
  const g = groupOf(ts);
  if (g === "Today") return `Today, ${clock(ts)}`;
  if (g === "Yesterday") return `Yesterday, ${clock(ts)}`;
  return `${shortDate(ts)}, ${clock(ts)}`;
}

export const titleCase = (s: string) =>
  s.replace(/[\w'’]+/g, (w, i) => (i > 0 && /^(a|an|the|and|or|of|to|in|on|for|with)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)));

export function fallbackTitle(text: string) {
  const words = text.replace(/[`*_#>\[\]()]/g, " ").trim().split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?]+$/, "");
  return words ? titleCase(words) : "New chat";
}

export function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
