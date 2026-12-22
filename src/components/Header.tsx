import { useRef, useState } from "react";
import { Icon } from "../lib/icons";
import { getChat, patchChat, togglePin, useData } from "../lib/data";
import { ModelPicker } from "./ModelPicker";
import { MenuItem, Popover, useIsMobile } from "./ui";
import { ui, openModal } from "../lib/ui";
import { useStore } from "../lib/store";
import { confirmDeleteChat, doArchive, openShare, toggleSidebar, toggleTemp, goNewChat } from "../lib/actions";
import { matchRoute, useLocation } from "../lib/router";
import { getGpt } from "../data/catalog";

function ChatMenu({ chatId, anchor, onClose }: { chatId: string; anchor: HTMLElement | null; onClose: () => void }) {
  const chat = getChat(chatId);
  if (!chat) return null;
  return (
    <Popover anchor={anchor} onClose={onClose} placement="bottom-end" width={220}>
      <MenuItem icon="pin" label={chat.pinned ? "Unpin chat" : "Pin chat"} onClick={() => (onClose(), togglePin(chatId))} />
      <MenuItem icon="archive" label="Archive" onClick={() => (onClose(), doArchive(chatId))} />
      <MenuItem icon="flag" label="Report" onClick={() => (onClose(), openModal("report", { chatId }))} />
      <MenuItem icon="trash-2" label="Delete" danger onClick={() => (onClose(), confirmDeleteChat(chatId))} />
    </Popover>
  );
}

export function Header() {
  const loc = useLocation();
  const route = matchRoute(loc.pathname);
  const collapsed = useStore(ui, (s) => s.collapsed);
  const temp = useStore(ui, (s) => s.temp);
  const mobile = useIsMobile();
  const [menu, setMenu] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const inChat = route.name === "chat";
  const chat = useData((d) => (route.name === "chat" ? d.chats.find((c) => c.id === route.chatId) : undefined));
  const showModel = ["home", "chat", "gpt", "project"].includes(route.name);
  const empty = route.name === "home" || route.name === "gpt" || route.name === "project";
  const chatId = route.name === "chat" ? route.chatId : null;
  const showMenuBtn = mobile;
  const gptName = getGpt(route.name === "gpt" ? route.gptId : chat?.gptId || undefined)?.name;

  return (
    <header className="header">
      <div className="header-left">
        {showMenuBtn && (
          <button className="icon-btn menu-btn" aria-label="Open sidebar" onClick={toggleSidebar}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 8h16M4 16h10" /></svg>
          </button>
        )}
        {showModel && <ModelPicker chatId={chatId} gptName={gptName} />}
      </div>
      <div className="header-right">
        {empty && route.name !== "project" && (
          <button className={"icon-btn" + (temp ? " on" : "")} data-tooltip={temp ? "Turn off temporary chat" : "Turn on temporary chat"} aria-label={temp ? "Turn off temporary chat" : "Turn on temporary chat"} aria-pressed={temp} onClick={toggleTemp}>
            <Icon name="temp-chat" size={22} fill={temp} stroke={temp ? 1.2 : 1.75} />
          </button>
        )}
        {inChat && chat && !chat.temp && (
          <>
            {!mobile && (
              <button className="share-btn" onClick={() => openShare(chat.id)}>
                <Icon name="upload" size={18} />
                Share
              </button>
            )}
            <button ref={more} className="icon-btn" aria-label="Open conversation options" data-tooltip="Open conversation options" onClick={() => setMenu(true)}>
              <Icon name="ellipsis" size={20} />
            </button>
            {menu && <ChatMenu chatId={chat.id} anchor={more.current} onClose={() => setMenu(false)} />}
          </>
        )}
        {inChat && chat?.temp && (
          <span className="temp-badge"><Icon name="temp-chat" size={16} /> Temporary</span>
        )}
        {mobile && (
          <button className="icon-btn" aria-label="New chat" onClick={() => goNewChat()}>
            <Icon name="square-pen" size={20} />
          </button>
        )}
      </div>
    </header>
  );
}
