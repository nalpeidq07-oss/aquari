import { useUserName, initialsOf } from "../lib/data";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "../lib/icons";
import { closeModal, ui } from "../lib/ui";
import { useStore } from "../lib/store";

// ---------- responsive ----------
const mq = typeof window !== "undefined" ? matchMedia("(max-width: 768px)") : null;
export function useIsMobile() {
  return useSyncExternalStore(
    (fn) => {
      mq?.addEventListener("change", fn);
      return () => mq?.removeEventListener("change", fn);
    },
    () => !!mq?.matches,
    () => false,
  );
}

// ---------- popover (desktop) / bottom sheet (phone) ----------
export function Popover({
  anchor, onClose, placement = "bottom-start", width, className = "", children, gap = 6, noSheet,
}: {
  anchor: HTMLElement | null; onClose: () => void; placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end" | "right-start" | "left-start";
  width?: number; className?: string; children: ReactNode; gap?: number; noSheet?: boolean;
}) {
  const mobile = useIsMobile() && !noSheet;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (mobile || !anchor || !ref.current) return;
    const a = anchor.getBoundingClientRect();
    const p = ref.current.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight;
    let left = a.left, top = a.bottom + gap;
    if (placement.startsWith("bottom")) top = a.bottom + gap;
    if (placement.startsWith("top")) top = a.top - p.height - gap;
    if (placement === "right-start") { left = a.right + 4; top = a.top - 6; }
    if (placement === "left-start") { left = a.left - p.width - 4; top = a.top - 6; }
    if (placement.endsWith("end") && !placement.startsWith("right") && !placement.startsWith("left")) left = a.right - p.width;
    if (placement === "right-start" && left + p.width > vw - 8) left = a.left - p.width - 4;
    left = Math.max(8, Math.min(left, vw - p.width - 8));
    if (top + p.height > vh - 8) top = placement.startsWith("bottom") ? Math.max(8, a.top - p.height - gap) : Math.max(8, vh - p.height - 8);
    top = Math.max(8, top);
    setPos({ left, top });
  }, [anchor, mobile, placement, gap, children]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      // clicks inside a nested popover (submenu) must not close the parent
      if ((t as HTMLElement).closest?.("[data-popover]")) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    document.addEventListener("mousedown", down);
    window.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("keydown", key, true);
    };
  }, [anchor, onClose]);

  if (mobile)
    return createPortal(
      <div className="sheet-scrim" data-popover onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={ref} className={"sheet " + className} role="menu" data-popover>
          <div className="sheet-handle" />
          {children}
        </div>
      </div>,
      document.body,
    );
  return createPortal(
    <div
      ref={ref}
      data-popover
      role="menu"
      className={"popover " + className}
      style={{ width, left: pos?.left ?? -9999, top: pos?.top ?? -9999, opacity: pos ? 1 : 0, transformOrigin: placement.startsWith("top") ? "bottom left" : "top left" }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function MenuItem({
  icon, label, hint, danger, onClick, chevron, disabled, checked, sub, subWidth = 240, children, className = "", desc,
}: {
  icon?: string; label?: ReactNode; hint?: string; danger?: boolean; onClick?: () => void; chevron?: boolean; disabled?: boolean; checked?: boolean;
  sub?: (close: () => void) => ReactNode; subWidth?: number; children?: ReactNode; className?: string; desc?: string;
}) {
  const [open, setOpen] = useState(false);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const timer = useRef<any>();
  const mobile = useIsMobile();
  return (
    <>
      <button
        ref={setEl}
        role="menuitem"
        disabled={disabled}
        className={"menu-item " + (danger ? "danger " : "") + (open ? "open " : "") + className}
        onClick={() => (sub ? setOpen(!open) : onClick?.())}
        onMouseEnter={() => sub && !mobile && (clearTimeout(timer.current), (timer.current = setTimeout(() => setOpen(true), 80)))}
        onMouseLeave={() => sub && (clearTimeout(timer.current))}
      >
        {icon && <Icon name={icon} size={20} />}
        <span className="menu-item-label">
          {label}
          {desc && <span className="menu-item-desc">{desc}</span>}
        </span>
        {children}
        {hint && <span className="menu-hint">{hint}</span>}
        {checked && <Icon name="check" size={18} />}
        {(chevron || sub) && <Icon name="chevron-right" size={16} className="menu-chev" />}
      </button>
      {open && sub && <Popover anchor={el} onClose={() => setOpen(false)} placement="right-start" width={subWidth}>{sub(() => setOpen(false))}</Popover>}
    </>
  );
}
export const MenuDivider = () => <div className="menu-divider" role="separator" />;

// ---------- modal ----------
export function Modal({
  id, onClose, width = 520, radius = 16, className = "", children, labelledBy, sheet = true, full,
}: {
  id?: string; onClose?: () => void; width?: number; radius?: number; className?: string; children: ReactNode; labelledBy?: string; sheet?: boolean; full?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => (onClose ? onClose() : closeModal(id)), [onClose, id]);
  const mobile = useIsMobile();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("[data-autofocus], input, textarea, select, button:not([aria-label='Close'])");
    (first || ref.current)?.focus();
    return () => prev?.focus?.();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-popover]")) return;
        e.stopPropagation();
        close();
      }
      if (e.key === "Tab" && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return createPortal(
    <div className={"overlay" + (full ? " full" : "")} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={"modal " + (sheet && mobile ? "as-sheet " : "") + className}
        style={mobile && sheet ? undefined : { width, maxWidth: "calc(100vw - 32px)", borderRadius: radius }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalHeader({ title, onClose, id }: { title: ReactNode; onClose: () => void; id?: string }) {
  return (
    <div className="modal-head">
      <h2 id={id}>{title}</h2>
      <button className="icon-btn" aria-label="Close" onClick={onClose}>
        <Icon name="x" size={20} />
      </button>
    </div>
  );
}

export function ConfirmModal({ title, body, confirm, danger, onConfirm, onClose }: { title: string; body: ReactNode; confirm: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal onClose={onClose} width={400} labelledBy="cm-title">
      <div className="confirm">
        <h2 id="cm-title">{title}</h2>
        <div className="confirm-body">{body}</div>
        <div className="confirm-actions">
          <button className="btn outline pill" onClick={onClose}>Cancel</button>
          <button data-autofocus className={"btn pill " + (danger ? "red" : "black")} onClick={() => (onConfirm(), onClose())}>{confirm}</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- toast + tooltip hosts ----------
export function ToastHost() {
  const t = useStore(ui, (s) => s.toast);
  if (!t) return null;
  return createPortal(
    <div className={"toast " + (t.tone || "green")} role="status" key={t.id}>
      <Icon name="check" size={16} stroke={2.2} className="toast-icon" />
      <span>{t.text}</span>
      {t.action && (
        <button className="toast-action" onClick={() => (t.action!.run(), ui.set({ toast: null }))}>
          {t.action.label}
        </button>
      )}
    </div>,
    document.body,
  );
}

export function TooltipHost() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    let timer: any;
    let cur: HTMLElement | null = null;
    const show = (el: HTMLElement) => {
      const text = el.getAttribute("data-tooltip");
      if (!text) return;
      const r = el.getBoundingClientRect();
      const below = el.getAttribute("data-tip-pos") !== "top";
      setTip({ text, x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6 });
      (document.body.dataset.tipBelow = below ? "1" : "");
    };
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.("[data-tooltip]") as HTMLElement | null;
      if (el === cur) return;
      cur = el;
      clearTimeout(timer);
      setTip(null);
      if (el) timer = setTimeout(() => show(el), 350);
    };
    const hide = () => { clearTimeout(timer); cur = null; setTip(null); };
    document.addEventListener("mouseover", over);
    document.addEventListener("mousedown", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mousedown", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);
  if (!tip) return null;
  const below = document.body.dataset.tipBelow === "1";
  return createPortal(
    <div className="tooltip" style={{ left: tip.x, top: tip.y, transform: `translate(-50%, ${below ? "0" : "-100%"})` }}>{tip.text}</div>,
    document.body,
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={"toggle" + (on ? " on" : "")} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/** Small select that opens a popover list (used all over Settings). */
export function Dropdown({ value, options, onChange, width = 200 }: { value: string; options: string[]; onChange: (v: string) => void; width?: number }) {
  const [open, setOpen] = useState(false);
  const [el, setEl] = useState<HTMLElement | null>(null);
  return (
    <>
      <button ref={setEl} className="dropdown-btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>
        {value}
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <Popover anchor={el} onClose={() => setOpen(false)} placement="bottom-end" width={width}>
          {options.map((o) => (
            <MenuItem key={o} label={o} checked={o === value} onClick={() => (onChange(o), setOpen(false))} />
          ))}
        </Popover>
      )}
    </>
  );
}

export function Skeleton({ w = "100%", h = 14, r = 8, style }: { w?: number | string; h?: number; r?: number; style?: React.CSSProperties }) {
  return <div className="skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function Avatar({ size = 32 }: { size?: number }) {
  const name = useUserName();
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initialsOf(name)}
    </span>
  );
}
