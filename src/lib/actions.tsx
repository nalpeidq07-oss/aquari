import { createStore } from "./store";
import { navigate } from "./router";
import { closeModal, nextHeading, openModal, setCollapsed, toast, ui } from "./ui";
import { archiveChat, createChat, data, deleteChat, getChat, getMessages, patchChat, type Attachment } from "./data";
import { branchChat, sendMessage } from "./chat";
import { copyText } from "../components/Markdown";
import { lastCodeBlock } from "./markdown";
import { DEFAULT_MODEL, isThinking, type Effort } from "./models";

// Model/thinking chosen on the empty state, used for the next new chat.
export const draft = createStore({ model: DEFAULT_MODEL, effort: "auto" as Effort }, { sync: true });

export function goNewChat(opts: { keepTemp?: boolean } = {}) {
  ui.set({ emptyHeading: nextHeading(), drawer: false, ...(opts.keepTemp ? {} : { temp: false }) });
  navigate("/");
  setTimeout(() => document.querySelector<HTMLTextAreaElement>(".composer textarea")?.focus(), 50);
}

export async function startChat(o: { text: string; attachments?: Attachment[]; tools?: string[]; projectId?: string | null; gptId?: string | null; model?: string; thinking?: boolean }) {
  const d = draft.get();
  const chat = createChat({ model: o.model ?? d.model, effort: d.effort, thinking: o.thinking ?? isThinking(d.effort), projectId: o.projectId ?? null, gptId: o.gptId ?? null, temp: ui.get().temp });
  navigate(`/c/${chat.id}`);
  ui.set({ drawer: false });
  await sendMessage(chat.id, { text: o.text, attachments: o.attachments, tools: o.tools });
  return chat.id;
}

export function confirmDeleteChat(chatId: string, then?: () => void) {
  const chat = getChat(chatId);
  if (!chat) return;
  openModal("confirm", {
    title: "Delete chat?",
    danger: true,
    confirm: "Delete",
    body: (
      <>
        <p>
          This will delete <strong>{chat.title}</strong>.
        </p>
        <p className="muted">
          Visit <a href="#" onClick={(e) => (e.preventDefault(), closeModal(), openModal("settings", { tab: "Personalization" }))}>settings</a> to delete any memories saved during this chat.
        </p>
      </>
    ),
    onConfirm: () => {
      const wasCurrent = location.pathname === `/c/${chatId}`;
      deleteChat(chatId);
      if (wasCurrent) goNewChat();
      toast("Chat deleted");
      then?.();
    },
  });
}

export function doArchive(chatId: string) {
  archiveChat(chatId, true);
  if (location.pathname === `/c/${chatId}`) goNewChat();
  toast("Chat archived", { action: { label: "Undo", run: () => archiveChat(chatId, false) }, ms: 5000 });
}

export function sharedUrl(chatId: string) {
  return `${location.origin}/share/${chatId}`;
}
export function openShare(chatId: string) {
  openModal("share", { chatId });
}

export function newProject() {
  openModal("create-project");
}

export function moveToProject(chatId: string, projectId: string | null) {
  patchChat(chatId, { projectId });
  toast(projectId ? "Moved to project" : "Removed from project", { tone: "dark" });
}

export function branch(chatId: string, msgId: string) {
  const id = branchChat(chatId, msgId);
  if (id) navigate(`/c/${id}`);
}

export function currentChatId(): string | null {
  const m = location.pathname.match(/^\/c\/([^/]+)/);
  return m ? m[1] : null;
}

export function copyLastResponse() {
  const id = currentChatId();
  if (!id) return;
  const last = [...getMessages(id)].reverse().find((m) => m.role === "assistant" && m.content);
  if (last) (copyText(last.content), toast("Copied", { tone: "dark", ms: 1500 }));
}
export function copyLastCode() {
  const id = currentChatId();
  if (!id) return;
  for (const m of [...getMessages(id)].reverse()) {
    const code = m.role === "assistant" ? lastCodeBlock(m.content) : null;
    if (code) return (copyText(code), toast("Code copied", { tone: "dark", ms: 1500 }));
  }
}

export function toggleSidebar() {
  if (matchMedia("(max-width: 768px)").matches) ui.set({ drawer: !ui.get().drawer });
  else setCollapsed(!ui.get().collapsed);
}

export function toggleTemp() {
  ui.set({ temp: !ui.get().temp });
}

export const projectOf = (id?: string | null) => data.get().projects.find((p) => p.id === id);
