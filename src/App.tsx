import { useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { Conversation } from "./components/Conversation";
import { ModalHost } from "./modals/ModalHost";
import { ToastHost, TooltipHost } from "./components/ui";
import { Lightbox, VoiceMode } from "./components/Overlays";
import { Home } from "./pages/Home";
import { Library } from "./pages/Library";
import { Gpts } from "./pages/Gpts";
import { ProjectPage } from "./pages/Project";
import { Codex } from "./pages/Codex";
import { SharePage } from "./modals/Share";
import { matchRoute, navigate, useLocation } from "./lib/router";
import { openModal, ui } from "./lib/ui";
import { useStore } from "./lib/store";
import { useData } from "./lib/data";
import { confirmDeleteChat, copyLastCode, copyLastResponse, currentChatId, goNewChat, toggleSidebar } from "./lib/actions";
import { getGpt } from "./data/catalog";

function useShortcuts() {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && e.shiftKey && k === "o") return (e.preventDefault(), goNewChat());
      if (mod && !e.shiftKey && k === "k") return (e.preventDefault(), openModal("search"));
      if (mod && k === "/") return (e.preventDefault(), openModal("shortcuts"));
      if (mod && e.shiftKey && k === "s") return (e.preventDefault(), toggleSidebar());
      if (mod && e.shiftKey && (k === ";" || e.code === "Semicolon")) return (e.preventDefault(), copyLastCode());
      if (mod && e.shiftKey && k === "c") return (e.preventDefault(), copyLastResponse());
      if (mod && e.shiftKey && (e.key === "Backspace" || e.key === "Delete")) {
        const id = currentChatId();
        if (id) (e.preventDefault(), confirmDeleteChat(id));
        return;
      }
      if (e.shiftKey && e.key === "Escape") {
        e.preventDefault();
        document.querySelector<HTMLTextAreaElement>(".composer textarea")?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}

export function App() {
  const loc = useLocation();
  const route = matchRoute(loc.pathname);
  const collapsed = useStore(ui, (s) => s.collapsed);
  const online = useStore(ui, (s) => s.online);
  const temp = useStore(ui, (s) => s.temp);
  const ready = useData((d) => d.ready);
  useShortcuts();

  useEffect(() => {
    if (route.name === "notfound") navigate("/", { replace: true });
    if (route.name !== "home" && route.name !== "gpt" && route.name !== "chat") ui.set({ temp: false });
    if (route.name === "chat") {
      const c = ui.get();
      void c;
    }
  }, [route.name]);
  // a temporary chat keeps the dark composer styling while open
  const chat = useData((d) => (route.name === "chat" ? d.chats.find((c) => c.id === route.chatId) : undefined));
  useEffect(() => {
    if (route.name === "chat" && chat) ui.set({ temp: !!chat.temp });
  }, [route.name, chat?.id]);

  if (route.name === "share")
    return (
      <>
        <SharePage chatId={route.chatId} />
        <ModalHost />
        <ToastHost />
        <TooltipHost />
      </>
    );

  let page = null;
  switch (route.name) {
    case "home": page = <Home key={"home" + temp} />; break;
    case "gpt": page = <Home key={route.gptId} gptId={route.gptId} />; break;
    case "chat": page = <Conversation key={route.chatId} chatId={route.chatId} />; break;
    case "library": page = <Library />; break;
    case "gpts": page = <Gpts />; break;
    case "codex": page = <Codex />; break;
    case "project": page = <ProjectPage projectId={route.projectId} />; break;
  }
  const gpt = route.name === "gpt" ? getGpt(route.gptId) : null;
  void gpt;

  return (
    <div className={"app" + (collapsed ? " collapsed" : "") + (temp ? " temp" : "")} data-ready={ready}>
      <Sidebar />
      <main className="main">
        {!online && <div className="offline-banner" role="alert">You're offline. Check your connection.</div>}
        <Header />
        <div className="main-content">{page}</div>
      </main>
      <ModalHost />
      <Lightbox />
      <VoiceMode />
      <ToastHost />
      <TooltipHost />
    </div>
  );
}
