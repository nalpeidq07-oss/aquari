// A small streaming-safe Markdown parser (GFM subset): headings, paragraphs, lists (nested, tasks), blockquotes,
// fenced code (an unclosed fence is still a code block), tables with alignment, hr, display math, image strips.

export type Align = "left" | "center" | "right" | null;
export type Block =
  | { t: "h"; level: number; text: string }
  | { t: "p"; text: string }
  | { t: "hr" }
  | { t: "code"; lang: string; code: string; closed: boolean }
  | { t: "file"; name: string; code: string; closed: boolean }
  | { t: "quote"; blocks: Block[] }
  | { t: "list"; ordered: boolean; start: number; items: { task: null | boolean; blocks: Block[] }[] }
  | { t: "table"; align: Align[]; head: string[]; rows: string[][] }
  | { t: "math"; tex: string }
  | { t: "images"; urls: string[] }
  | { t: "image"; alt: string; url: string };

/** `\( x \)` -> `$$ x $$` (inline) and `\[ x \]` -> display `$$` block. Code spans and fences are left untouched. */
export function normalizeMath(src: string): string {
  const fix = (p: string) =>
    p
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => `\n\n$$\n${m.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => `$$${m.trim()}$$`);
  // A fence closes only on the same number of backticks, so a file can hold code blocks of its own.
  const re = /(`{3,})[\s\S]*?(?:\1|$)|`[^`\n]*`/g;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    out += fix(src.slice(last, m.index)) + m[0];
    last = re.lastIndex;
  }
  return out + fix(src.slice(last));
}

const indentOf = (l: string) => l.match(/^\s*/)![0].replace(/\t/g, "    ").length;
const isBlank = (l: string) => /^\s*$/.test(l);
const LIST_RE = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const HR_RE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const TABLE_DELIM_RE = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (c === "`") {
      inCode = !inCode;
      cur += c;
    } else if (c === "|" && !inCode) {
      cells.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

export function parseBlocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }

    // fenced code
    let m = line.match(/^(\s*)(`{3,}|~{3,})\s*(.*)$/);
    if (m) {
      const fence = m[2];
      const ind = m[1].length;
      const file = m[3].match(/^file:\s*(.+?)\s*$/i)?.[1];
      const lang = m[3].match(/^[\w+#.-]*/)![0].toLowerCase();
      const body: string[] = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        const l = lines[i];
        if (new RegExp("^\\s*" + fence[0] + "{" + fence.length + ",}\\s*$").test(l)) {
          closed = true;
          i++;
          break;
        }
        body.push(ind ? l.replace(new RegExp("^\\s{0," + ind + "}"), "") : l);
        i++;
      }
      if (file) out.push({ t: "file", name: file, code: body.join("\n"), closed });
      else if (lang === "images") out.push({ t: "images", urls: body.map((b) => b.trim()).filter(Boolean) });
      else out.push({ t: "code", lang, code: body.join("\n"), closed });
      continue;
    }

    // display math $$ ... $$
    if (/^\s*\$\$/.test(line)) {
      const first = line.trim().slice(2);
      if (first.endsWith("$$") && first.length > 2) {
        out.push({ t: "math", tex: first.slice(0, -2).trim() });
        i++;
        continue;
      }
      if (first.trim() === "" || !first.includes("$$")) {
        const body: string[] = first.trim() ? [first] : [];
        i++;
        while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i]) && !lines[i].trim().endsWith("$$")) body.push(lines[i++]);
        if (i < lines.length) {
          const l = lines[i].trim();
          if (l !== "$$") body.push(l.slice(0, -2));
          i++;
        }
        out.push({ t: "math", tex: body.join("\n").trim() });
        continue;
      }
    }

    // heading
    m = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m) {
      out.push({ t: "h", level: m[1].length, text: m[2] });
      i++;
      continue;
    }

    if (HR_RE.test(line)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }

    // table
    if (line.includes("|") && i + 1 < lines.length && TABLE_DELIM_RE.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitRow(line);
      const delim = splitRow(lines[i + 1]);
      if (head.length === delim.length || delim.length > 0) {
        const align: Align[] = delim.map((d) => (d.startsWith(":") && d.endsWith(":") ? "center" : d.endsWith(":") ? "right" : d.startsWith(":") ? "left" : null));
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && !isBlank(lines[i]) && lines[i].includes("|")) {
          const r = splitRow(lines[i]);
          while (r.length < head.length) r.push("");
          rows.push(r.slice(0, Math.max(head.length, 1)));
          i++;
        }
        out.push({ t: "table", align, head, rows });
        continue;
      }
    }

    // blockquote
    if (/^\s{0,3}>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        body.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
        i++;
      }
      out.push({ t: "quote", blocks: parseBlocks(body) });
      continue;
    }

    // list
    m = line.match(LIST_RE);
    if (m && !HR_RE.test(line)) {
      const baseIndent = indentOf(line);
      const ordered = /\d/.test(m[2]);
      const start = ordered ? parseInt(m[2], 10) : 1;
      const items: { task: null | boolean; blocks: Block[] }[] = [];
      while (i < lines.length) {
        const cur = lines[i].match(LIST_RE);
        if (!cur || indentOf(lines[i]) !== baseIndent || /\d/.test(cur[2]) !== ordered || HR_RE.test(lines[i])) break;
        const markerLen = lines[i].length - cur[3].length;
        const contentIndent = Math.max(markerLen, baseIndent + 2);
        const body: string[] = [cur[3]];
        i++;
        while (i < lines.length) {
          const l = lines[i];
          if (isBlank(l)) {
            // a blank line stays in the item only if the next non-blank line is indented into it
            let j = i + 1;
            while (j < lines.length && isBlank(lines[j])) j++;
            if (j < lines.length && indentOf(lines[j]) >= contentIndent) {
              for (; i < j; i++) body.push("");
              continue;
            }
            break;
          }
          if (indentOf(l) >= contentIndent) {
            body.push(l.replace(new RegExp("^\\s{0," + contentIndent + "}"), ""));
            i++;
            continue;
          }
          // lazy continuation of a paragraph
          const isMarker = LIST_RE.test(l);
          const prev = body[body.length - 1];
          if (!isMarker && prev !== "" && !/^\s{0,3}(#{1,6}\s|>|```)/.test(l) && !HR_RE.test(l)) {
            body.push(l.trim());
            i++;
            continue;
          }
          break;
        }
        let task: null | boolean = null;
        const tm = body[0].match(/^\[( |x|X)\]\s+(.*)$/);
        if (tm) {
          task = tm[1].toLowerCase() === "x";
          body[0] = tm[2];
        }
        items.push({ task, blocks: parseBlocks(body) });
        // skip a single blank line between items of the same list
        let j = i;
        while (j < lines.length && isBlank(lines[j])) j++;
        if (j > i && j < lines.length) {
          const nx = lines[j].match(LIST_RE);
          if (nx && indentOf(lines[j]) === baseIndent && /\d/.test(nx[2]) === ordered) i = j;
        }
      }
      out.push({ t: "list", ordered, start, items });
      continue;
    }

    // paragraph (until blank line or a block starter)
    const para: string[] = [line];
    i++;
    while (i < lines.length) {
      const l = lines[i];
      if (isBlank(l)) break;
      if (/^\s{0,3}(#{1,6}\s|>|(`{3,}|~{3,}))/.test(l) || HR_RE.test(l) || LIST_RE.test(l) || /^\s*\$\$/.test(l)) break;
      if (l.includes("|") && i + 1 < lines.length && TABLE_DELIM_RE.test(lines[i + 1]) && lines[i + 1].includes("-")) break;
      para.push(l);
      i++;
    }
    const text = para.join("\n").trim();
    const im = text.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (im) out.push({ t: "image", alt: im[1], url: im[2] });
    else out.push({ t: "p", text });
  }
  return out;
}

export function parseMarkdown(src: string): Block[] {
  return parseBlocks(normalizeMath(src).replace(/\r\n?/g, "\n").split("\n"));
}

/** Plain text of a markdown source (used for search snippets and copy). */
export function stripMarkdown(s: string) {
  return s
    .replace(/(`{3,})[\s\S]*?\1/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function lastCodeBlock(src: string): string | null {
  const re = /(`{3,})[^\n]*\n([\s\S]*?)(?:\1|$)/g;
  let m: RegExpExecArray | null;
  let last: string | null = null;
  while ((m = re.exec(src))) last = m[2].replace(/\n$/, "");
  return last;
}
