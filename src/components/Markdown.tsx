import { createContext, memo, useContext, useMemo, useState, type ReactNode } from "react";
import katex from "katex";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import css from "highlight.js/lib/languages/css";
import xml from "highlight.js/lib/languages/xml";
import java from "highlight.js/lib/languages/java";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import go from "highlight.js/lib/languages/go";
import rust from "highlight.js/lib/languages/rust";
import yaml from "highlight.js/lib/languages/yaml";
import markdown from "highlight.js/lib/languages/markdown";
import diff from "highlight.js/lib/languages/diff";
import ruby from "highlight.js/lib/languages/ruby";
import php from "highlight.js/lib/languages/php";
import swift from "highlight.js/lib/languages/swift";
import kotlin from "highlight.js/lib/languages/kotlin";
import { Icon } from "../lib/icons";
import { parseMarkdown, type Block, type Align } from "../lib/markdown";
import { openLightbox, toast } from "../lib/ui";
import { downloadFile, extension, safeName } from "../lib/download";
import { t } from "../lib/i18n";

const Streaming = createContext(false);

const LANGS: Record<string, any> = { python, javascript, typescript, sql, bash, json, css, xml, java, c, cpp, go, rust, yaml, markdown, diff, ruby, php, swift, kotlin };
Object.entries(LANGS).forEach(([k, v]) => hljs.registerLanguage(k, v));
const ALIAS: Record<string, string> = { py: "python", js: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", sh: "bash", shell: "bash", zsh: "bash", html: "xml", svg: "xml", yml: "yaml", md: "markdown", "c++": "cpp", rs: "rust", golang: "go", rb: "ruby", kt: "kotlin", postgres: "sql", postgresql: "sql", mysql: "sql", sqlite: "sql", jsonc: "json" };
const LABEL: Record<string, string> = { python: "Python", javascript: "JavaScript", typescript: "TypeScript", tsx: "TSX", jsx: "JSX", sql: "SQL", bash: "Bash", json: "JSON", css: "CSS", html: "HTML", xml: "XML", java: "Java", c: "C", cpp: "C++", go: "Go", rust: "Rust", yaml: "YAML", markdown: "Markdown", csv: "CSV", diff: "Diff", ruby: "Ruby", php: "PHP", swift: "Swift", kotlin: "Kotlin", text: "Text", txt: "Text", plaintext: "Text" };

function highlight(code: string, lang: string): string {
  const l = ALIAS[lang] || lang;
  try {
    if (l && hljs.getLanguage(l)) return hljs.highlight(code, { language: l, ignoreIllegals: true }).value;
  } catch {}
  return code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function copyText(text: string) {
  return navigator.clipboard?.writeText(text).catch(() => fallbackCopy(text)) ?? fallbackCopy(text);
}
function fallbackCopy(text: string) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch {}
  ta.remove();
}

export function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlight(code, lang), [code, lang]);
  const label = LABEL[lang] || (lang ? lang[0].toUpperCase() + lang.slice(1) : "Code");
  return (
    <div className="codeblock" data-code-block>
      <div className="codeblock-head">
        <span className="codeblock-lang">
          <Icon name="code" size={16} stroke={1.9} />
          {label}
        </span>
        <span className="codeblock-actions">
          <button className={"icon-btn sm" + (wrap ? " on" : "")} data-tooltip={wrap ? "Unwrap lines" : "Wrap lines"} aria-label="Wrap lines" onClick={() => setWrap(!wrap)}>
            <Icon name="wrap-text" size={16} />
          </button>
          <button
            className="icon-btn sm"
            data-tooltip={copied ? "Copied" : "Copy code"}
            aria-label="Copy code"
            onClick={() => {
              copyText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            <Icon name={copied ? "check" : "copy"} size={16} />
          </button>
        </span>
      </div>
      <pre className={"codeblock-pre" + (wrap ? " wrap" : "")}>
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

function FileCard({ name: raw, code, closed }: { name: string; code: string; closed: boolean }) {
  const streaming = useContext(Streaming);
  const name = safeName(raw);
  const writing = !closed && streaming;
  const bytes = new Blob([code]).size;
  const size = bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
  const info = writing ? t("Writing…") : !closed ? t("Incomplete file") : [extension(name).toUpperCase(), size].filter(Boolean).join(" · ");
  return (
    <button type="button" className="file-card" data-testid="file-card" disabled={writing} aria-label={`${t("Download")} ${name}`} onClick={() => downloadFile(name, code)}>
      <Icon name="file-text" size={22} />
      <span className="file-card-text">
        <b>{name}</b>
        <small>{info}</small>
      </span>
      <Icon name="download" size={18} />
    </button>
  );
}

const texCache = new Map<string, string>();
function renderTex(tex: string, display: boolean) {
  const key = (display ? "D" : "I") + tex;
  let h = texCache.get(key);
  if (h === undefined) {
    try {
      h = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore" });
    } catch {
      h = tex;
    }
    if (texCache.size > 500) texCache.clear();
    texCache.set(key, h);
  }
  return h;
}

const DOMAIN_RE = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\s*\+\d+)?$/i;

export function renderInline(s: string, k = ""): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  let n = 0;
  const flush = () => {
    if (buf) {
      out.push(buf);
      buf = "";
    }
  };
  const push = (el: ReactNode) => {
    flush();
    out.push(el);
  };
  const find = (str: string, from: number, tok: string) => {
    let j = from;
    while ((j = str.indexOf(tok, j)) !== -1) {
      if (str[j - 1] === "\\") {
        j += tok.length;
        continue;
      }
      return j;
    }
    return -1;
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\" && i + 1 < s.length && /[\\`*_{}\[\]()#+\-.!|$~<>]/.test(s[i + 1])) {
      buf += s[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (s[i + run] === "`") run++;
      const tick = "`".repeat(run);
      const end = s.indexOf(tick, i + run);
      if (end > -1) {
        push(<code key={k + n++} className="inline-code">{s.slice(i + run, end).replace(/^ (.*) $/, "$1")}</code>);
        i = end + run;
        continue;
      }
    }
    if (ch === "$" && s[i + 1] === "$") {
      const end = s.indexOf("$$", i + 2);
      if (end > i + 2) {
        push(<span key={k + n++} className="math-inline" dangerouslySetInnerHTML={{ __html: renderTex(s.slice(i + 2, end).trim(), false) }} />);
        i = end + 2;
        continue;
      }
    }
    if (ch === "!" && s[i + 1] === "[") {
      const m = s.slice(i).match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/);
      if (m) {
        push(<img key={k + n++} className="md-img" src={m[2]} alt={m[1]} loading="lazy" onClick={() => openLightbox([{ url: m[2], prompt: m[1] }])} />);
        i += m[0].length;
        continue;
      }
    }
    if (ch === "[") {
      // find matching ] with nesting, then (url)
      let depth = 0;
      let j = i;
      for (; j < s.length; j++) {
        if (s[j] === "\\") j++;
        else if (s[j] === "[") depth++;
        else if (s[j] === "]" && --depth === 0) break;
      }
      if (j < s.length && s[j + 1] === "(") {
        const close = s.indexOf(")", j + 2);
        if (close > -1) {
          const text = s.slice(i + 1, j);
          const raw = s.slice(j + 2, close).trim().split(/\s+/)[0];
          const href = /^(https?:|mailto:|#|\/)/i.test(raw) ? raw : undefined;
          const pill = DOMAIN_RE.test(text.trim());
          push(
            pill ? (
              <a key={k + n++} className="cite" href={href} target="_blank" rel="noreferrer noopener">
                {text.trim()}
              </a>
            ) : (
              <a key={k + n++} href={href} target="_blank" rel="noreferrer noopener">
                {renderInline(text, k + n + "l")}
              </a>
            ),
          );
          i = close + 1;
          continue;
        }
      }
    }
    if ((ch === "*" || ch === "_") && s[i + 1] === ch) {
      const end = find(s, i + 2, ch + ch);
      if (end > i + 2 && !/\s/.test(s[i + 2]) ) {
        push(<strong key={k + n++}>{renderInline(s.slice(i + 2, end), k + n + "b")}</strong>);
        i = end + 2;
        continue;
      }
    }
    if (ch === "~" && s[i + 1] === "~") {
      const end = find(s, i + 2, "~~");
      if (end > i + 2) {
        push(<del key={k + n++}>{renderInline(s.slice(i + 2, end), k + n + "d")}</del>);
        i = end + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && s[i + 1] !== ch && s[i + 1] !== " " && s[i + 1] !== undefined) {
      const prevWord = ch === "_" && /\w/.test(s[i - 1] || "");
      if (!prevWord) {
        let end = i + 1;
        let found = -1;
        while ((end = s.indexOf(ch, end)) !== -1) {
          if (s[end - 1] !== "\\" && s[end + 1] !== ch && s[end - 1] !== ch && s[end - 1] !== " " && !(ch === "_" && /\w/.test(s[end + 1] || ""))) {
            found = end;
            break;
          }
          end++;
        }
        if (found > i + 1) {
          push(<em key={k + n++}>{renderInline(s.slice(i + 1, found), k + n + "e")}</em>);
          i = found + 1;
          continue;
        }
      }
    }
    if (ch === "h") {
      const m = s.slice(i).match(/^https?:\/\/[^\s<>)\]]+[^\s<>)\].,;:!?]/);
      if (m && (i === 0 || /[\s(]/.test(s[i - 1]))) {
        push(<a key={k + n++} href={m[0]} target="_blank" rel="noreferrer noopener">{m[0]}</a>);
        i += m[0].length;
        continue;
      }
    }
    if (ch === "<") {
      const m = s.slice(i).match(/^<br\s*\/?>/i);
      if (m) {
        push(<br key={k + n++} />);
        i += m[0].length;
        continue;
      }
    }
    if (ch === "\n" && s[i - 1] === " " && s[i - 2] === " ") {
      buf = buf.replace(/ +$/, "");
      push(<br key={k + n++} />);
      i++;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

const NUM_RE = /^[-+−]?[$€£¥]?\s?[-+−]?\d[\d,]*(\.\d+)?\s?[%kKmMbB]?$/;

function TableView({ b }: { b: Extract<Block, { t: "table" }> }) {
  const aligns: Align[] = b.head.map((_, ci) => {
    const explicit = b.align[ci];
    if (explicit) return explicit;
    const col = b.rows.map((r) => (r[ci] || "").trim()).filter(Boolean);
    return col.length && col.every((c) => NUM_RE.test(c.replace(/\*\*/g, ""))) ? "right" : "left";
  });
  return (
    <div className="md-table-wrap">
      <table className="md-table">
        <thead>
          <tr>
            {b.head.map((h, i) => (
              <th key={i} style={{ textAlign: aligns[i] || "left" }}>{renderInline(h, "th" + i)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.rows.map((r, ri) => (
            <tr key={ri}>
              {b.head.map((_, ci) => (
                <td key={ci} style={{ textAlign: aligns[ci] || "left" }}>{renderInline(r[ci] || "", `td${ri}-${ci}`)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImageStrip({ urls }: { urls: string[] }) {
  const shown = urls.slice(0, 3);
  return (
    <div className={"image-strip n" + shown.length}>
      {shown.map((u, i) => (
        <button key={i} className="image-tile" onClick={() => openLightbox(urls.map((x) => ({ url: x })), i)} aria-label={`Open image ${i + 1}`}>
          <LazyImg src={u} />
          {i === shown.length - 1 && urls.length > shown.length && (
            <span className="image-count">
              <Icon name="images" size={14} stroke={2} />
              {urls.length}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function LazyImg({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return <img src={src} alt={alt} className={"fade-img " + (ok ? "loaded " : "") + className} onLoad={() => setOk(true)} onError={() => setOk(true)} loading="lazy" />;
}

function BlockView({ b }: { b: Block }): ReactNode {
  switch (b.t) {
    case "h": {
      const Tag = (b.level <= 3 ? `h${b.level}` : "h4") as any;
      return <Tag className={"md-h md-h" + Math.min(b.level, 4)}>{renderInline(b.text)}</Tag>;
    }
    case "p":
      return <p className="md-p">{renderInline(b.text)}</p>;
    case "hr":
      return <hr className="md-hr" />;
    case "code":
      return <CodeBlock lang={b.lang} code={b.code} />;
    case "file":
      return <FileCard name={b.name} code={b.code} closed={b.closed} />;
    case "quote":
      return <blockquote className="md-quote">{b.blocks.map((x, i) => <BlockMemo key={i} b={x} />)}</blockquote>;
    case "math":
      return <div className="math-display" dangerouslySetInnerHTML={{ __html: renderTex(b.tex, true) }} />;
    case "images":
      return <ImageStrip urls={b.urls} />;
    case "image":
      return <img className="md-img block" src={b.url} alt={b.alt} loading="lazy" onClick={() => openLightbox([{ url: b.url, prompt: b.alt }])} />;
    case "table":
      return <TableView b={b} />;
    case "list": {
      const Tag = (b.ordered ? "ol" : "ul") as any;
      const hasTask = b.items.some((x) => x.task !== null);
      return (
        <Tag className={"md-list" + (hasTask ? " tasks" : "")} start={b.ordered && b.start !== 1 ? b.start : undefined}>
          {b.items.map((it, i) => (
            <li key={i} className={it.task !== null ? "task" : undefined}>
              {it.task !== null && <input type="checkbox" checked={it.task} readOnly tabIndex={-1} aria-label={it.task ? "done" : "to do"} />}
              <div className="li-body">
                {it.blocks.map((x, j) => (x.t === "p" && it.blocks.length === 1 ? <span key={j}>{renderInline(x.text)}</span> : <BlockMemo key={j} b={x} />))}
              </div>
            </li>
          ))}
        </Tag>
      );
    }
  }
}
const BlockMemo = memo(BlockView, (a, b) => JSON.stringify(a.b) === JSON.stringify(b.b));

export const Markdown = memo(function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <Streaming.Provider value={streaming}>
      <div className="markdown">
        {blocks.map((b, i) => (
          <BlockMemo key={i} b={b} />
        ))}
      </div>
    </Streaming.Provider>
  );
});

export function notifyCopied(msg = "Copied") {
  toast(msg, { tone: "dark", ms: 1600 });
}
