import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../lib/icons";
import { BrandMark } from "./ModelPicker";
import { useData, useUserName, handleOf, patchChat, renameChat, togglePin, type Chat } from "../lib/data";
import { navigate, useLocation, matchRoute } from "../lib/router";
import { openModal, setCollapsed, ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { GROUP_ORDER, groupOf, isMac, type Group } from "../lib/time";
import { Avatar, MenuDivider, MenuItem, Popover, Skeleton, useIsMobile } from "./ui";
import { confirmDeleteChat, doArchive, goNewChat, moveToProject, newProject, openShare } from "../lib/actions";

const mod = isMac ? "⌘" : "Ctrl+";
const shift = isMac ? "⇧" : "Shift+";

function Row({ icon, label, hint, active, onClick, tip }: { icon: string; label: string; hint?: string; active?: boolean; onClick: () => void; tip?: string }) {
  return (
    <button className={"sb-row" + (active ? " active" : "")} onClick={onClick} data-tooltip={tip}>
      <Icon name={icon} size={20} />
      <span className="sb-row-label">{label}</span>
      {hint && <span className="sb-hint">{hint}</span>}
    </button>
  );
}

export function ChatRowMenu({ chat, anchor, onClose, onRename }: { chat: Chat; anchor: HTMLElement | null; onClose: () => void; onRename: () => void }) {
  const projects = useData((d) => d.projects);
  return (
    <Popover anchor={anchor} onClose={onClose} placement="bottom-start" width={236}>
      <MenuItem icon="upload" label="Share" onClick={() => (onClose(), openShare(chat.id))} />
      <MenuItem icon="pencil" label="Rename" onClick={() => (onClose(), onRename())} />
      <MenuItem
        icon="folder"
        label="Move to project"
        sub={(close) => (
          <>
            {projects.map((p) => (
              <MenuItem key={p.id} icon="folder" label={p.name} checked={chat.projectId === p.id} onClick={() => (close(), onClose(), moveToProject(chat.id, chat.projectId === p.id ? null : p.id))} />
            ))}
            <MenuDivider />
            <MenuItem icon="folder-plus" label="New project" onClick={() => (close(), onClose(), newProject())} />
          </>
        )}
      />
      <MenuItem icon="pin" label={chat.pinned ? "Unpin chat" : "Pin chat"} onClick={() => (onClose(), togglePin(chat.id))} />
      <MenuItem icon="archive" label="Archive" onClick={() => (onClose(), doArchive(chat.id))} />
      <MenuItem icon="trash-2" label="Delete" danger onClick={() => (onClose(), confirmDeleteChat(chat.id))} />
    </Popover>
  );
}

function ChatRow({ chat, active, renaming, setRenaming }: { chat: Chat; active: boolean; renaming: boolean; setRenaming: (v: string | null) => void }) {
  const [menu, setMenu] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [val, setVal] = useState(chat.title);
  const fresh = chat.titleFresh && Date.now() - chat.titleFresh < 4000;
  useEffect(() => setVal(chat.title), [chat.title, renaming]);
  if (renaming)
    return (
      <div className="sb-row renaming">
        <input
          autoFocus
          value={val}
          aria-label="Rename chat"
          onChange={(e) => setVal(e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Enter") (renameChat(chat.id, val), setRenaming(null));
            if (e.key === "Escape") setRenaming(null);
          }}
          onBlur={() => setRenaming(null)}
        />
      </div>
    );
  return (
    <div className={"sb-row chat" + (active || menu ? " active" : "") + (menu ? " menu-open" : "")} onContextMenu={(e) => (e.preventDefault(), setMenu(true))}>
      <a
        href={`/c/${chat.id}`}
        className="sb-chat-link"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey) return;
          e.preventDefault();
          ui.set({ drawer: false });
          navigate(`/c/${chat.id}`);
        }}
      >
        {chat.pinned && <Icon name="pin" size={14} className="pin-ico" />}
        <span className={"sb-title" + (fresh ? " title-fade" : "")} key={fresh ? chat.titleFresh : "t"}>{chat.title}</span>
      </a>
      <button ref={btn} className="sb-more" aria-label="Open conversation options" onClick={() => setMenu(true)}>
        <Icon name="ellipsis" size={18} />
      </button>
      {menu && <ChatRowMenu chat={chat} anchor={btn.current} onClose={() => setMenu(false)} onRename={() => setRenaming(chat.id)} />}
    </div>
  );
}

function ProfileMenu({ anchor, onClose }: { anchor: HTMLElement | null; onClose: () => void }) {
  const name = useUserName();
  return (
    <Popover anchor={anchor} onClose={onClose} placement="top-start" width={248} gap={8}>
      <div className="profile-head">
        <Avatar size={32} />
        <div>
          <div className="profile-name">{name}</div>
          <div className="profile-handle">@{handleOf(name)}</div>
        </div>
      </div>
      <MenuDivider />
      <MenuItem icon="pencil" label="Change name" onClick={() => (onClose(), openModal("settings", { tab: "Account" }))} />
      <MenuItem icon="sparkles" label="Upgrade plan" onClick={() => (onClose(), openModal("upgrade"))} />
      <MenuItem icon="smile-plus" label="Personalization" onClick={() => (onClose(), openModal("settings", { tab: "Personalization" }))} />
      <MenuItem icon="settings" label="Settings" onClick={() => (onClose(), openModal("settings"))} />
      <MenuDivider />
      <MenuItem icon="keyboard" label="Keyboard shortcuts" onClick={() => (onClose(), openModal("shortcuts"))} />
    </Popover>
  );
}

function Profile({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const name = useUserName();
  return (
    <div className={"sb-profile" + (compact ? " compact" : "")}>
      <button ref={ref} className="profile-btn" onClick={() => setOpen(!open)} aria-label="Open profile menu" data-tooltip={compact ? name : undefined}>
        <Avatar size={compact ? 32 : 38} />
        {!compact && (
          <span className="profile-text">
            <span className="profile-name">{name}</span>
          </span>
        )}
        {!compact && <Icon name="chevron-down" size={15} className="profile-chev" />}
      </button>
      {open && <ProfileMenu anchor={ref.current} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Rail() {
  const route = matchRoute(useLocation().pathname);
  const [hover, setHover] = useState(false);
  return (
    <div className="rail">
      <button className="rail-logo icon-btn" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onClick={() => setCollapsed(false)} data-tooltip="Open sidebar" data-tip-pos="below" aria-label="Open sidebar">
        {hover ? <Icon name="panel-left" size={20} /> : <BrandMark size={24} />}
      </button>
      <div className="rail-nav">
        <button className="icon-btn" data-tooltip="New chat" aria-label="New chat" onClick={() => goNewChat()}><Icon name="square-pen" /></button>
        <button className="icon-btn" data-tooltip="Search chats" aria-label="Search chats" onClick={() => openModal("search")}><Icon name="search" /></button>
        <button className={"icon-btn" + (route.name === "library" ? " active" : "")} data-tooltip="Library" aria-label="Library" onClick={() => navigate("/library")}><Icon name="images" /></button>
      </div>
      <div className="rail-bottom"><Profile compact /></div>
    </div>
  );
}

/** Older date groups start folded; recent ones are always open. */
function ChatGroup({ name, hasActive, children }: { name: Group; hasActive: boolean; children: React.ReactNode }) {
  const fixed = name === "Pinned" || name === "Today" || name === "Yesterday";
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = fixed || (toggled ?? hasActive);
  return (
    <div>
      {fixed ? (
        <div className="sb-group">{name === "Pinned" && <Icon name="pin" size={14} />}{name}</div>
      ) : (
        <button className="sb-group" aria-expanded={open} onClick={() => setToggled(!open)}>
          {name}
          <Icon name={open ? "chevron-down" : "chevron-right"} size={14} />
        </button>
      )}
      {open && children}
    </div>
  );
}

export function Sidebar() {
  const collapsed = useStore(ui, (s) => s.collapsed);
  const drawer = useStore(ui, (s) => s.drawer);
  const mobile = useIsMobile();
  const loc = useLocation();
  const route = matchRoute(loc.pathname);
  const ready = useData((d) => d.ready);
  const chats = useData((d) => d.chats);
  const projects = useData((d) => d.projects);
  const [renaming, setRenaming] = useState<string | null>(null);

  const groups = useMemo(() => {
    const vis = chats.filter((c) => !c.archived && !c.temp);
    const map = new Map<Group, Chat[]>();
    for (const c of vis) {
      const g: Group = c.pinned ? "Pinned" : groupOf(c.updatedAt);
      map.set(g, [...(map.get(g) || []), c]);
    }
    for (const [, v] of map) v.sort((a, b) => b.updatedAt - a.updatedAt);
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => [g, map.get(g)!] as const);
  }, [chats]);

  const activeChat = route.name === "chat" ? route.chatId : null;
  const isRail = collapsed && !mobile;
  const close = () => (mobile ? ui.set({ drawer: false }) : setCollapsed(true));

  return (
    <>
      {mobile && drawer && <div className="drawer-scrim" onClick={() => ui.set({ drawer: false })} />}
      <aside className={"sidebar" + (isRail ? " rail-mode" : "") + (mobile ? " drawer" : "") + (mobile && drawer ? " open" : "")} aria-label="Sidebar">
        {isRail ? (
          <Rail />
        ) : (
          <div className="sb-inner">
            <div className="sb-top">
              <button className="brand" aria-label="New chat" onClick={() => goNewChat()}><BrandMark size={32} /></button>
              <button className="icon-btn" data-tooltip="Close sidebar" aria-label="Close sidebar" onClick={close}><Icon name="panel-left" /></button>
            </div>
            <nav className="sb-nav">
              <Row icon="square-pen" label="New chat" hint={`${shift}${mod}O`.replace("⇧⌘", "⇧⌘")} onClick={() => goNewChat()} />
              <Row icon="search" label="Search chats" hint={`${mod}K`} onClick={() => (ui.set({ drawer: false }), openModal("search"))} />
              <Row icon="sparkles" label="Compare models" onClick={() => (ui.set({ drawer: false }), openModal("compare"))} />
              <Row icon="lightbulb" label="Local AI" onClick={() => (ui.set({ drawer: false }), openModal("local"))} />
              <Row icon="images" label="Library" active={route.name === "library"} onClick={() => (ui.set({ drawer: false }), navigate("/library"))} />
            </nav>
            <div className="sb-scroll">
              <div className="sb-section">Projects</div>
              <Row icon="folder-plus" label="New project" onClick={() => newProject()} />
              {projects.map((p) => (
                <Row key={p.id} icon="folder" label={p.name} active={route.name === "project" && route.projectId === p.id} onClick={() => (ui.set({ drawer: false }), navigate(`/project/${p.id}`))} />
              ))}
              <div className="sb-section">Chats</div>
              {!ready ? (
                <div className="sb-skeleton">
                  {[70, 55, 82, 48, 66, 74, 52].map((w, i) => <Skeleton key={i} w={`${w}%`} h={14} style={{ margin: "11px 10px" }} />)}
                </div>
              ) : (
                groups.map(([g, list]) => (
                  <ChatGroup key={g} name={g} hasActive={list.some((c) => c.id === activeChat)}>
                    {list.map((c) => (
                      <ChatRow key={c.id} chat={c} active={c.id === activeChat} renaming={renaming === c.id} setRenaming={setRenaming} />
                    ))}
                  </ChatGroup>
                ))
              )}
              {ready && groups.length === 0 && <div className="sb-empty">Your chats will appear here.</div>}
            </div>
            <Profile />
          </div>
        )}
      </aside>
    </>
  );
}

export { patchChat };
