import { useStore } from "../lib/store";
import { closeModal, ui } from "../lib/ui";
import { ConfirmModal } from "../components/ui";
import { SearchModal } from "./Search";
import { ShareModal } from "./Share";
import { ArchivedModal, CreateProjectModal, FeedbackModal, GptModal, MemoriesModal, ReportModal, SharedLinksModal, ShortcutsModal } from "./Small";
import { SettingsModal } from "./Settings";
import { UpgradeModal } from "./Upgrade";
import { CompareModal } from "./Compare";
import { LocalAIModal } from "./LocalAI";

export function ModalHost() {
  const modals = useStore(ui, (s) => s.modals);
  return (
    <>
      {modals.map((m) => {
        const p = m.props || {};
        switch (m.type) {
          case "search": return <SearchModal key={m.id} id={m.id} />;
          case "share": return <ShareModal key={m.id} id={m.id} chatId={p.chatId} />;
          case "feedback": return <FeedbackModal key={m.id} id={m.id} chatId={p.chatId} msgId={p.msgId} />;
          case "report": return <ReportModal key={m.id} id={m.id} />;
          case "create-project": return <CreateProjectModal key={m.id} id={m.id} />;
          case "shortcuts": return <ShortcutsModal key={m.id} id={m.id} />;
          case "gpt": return <GptModal key={m.id} id={m.id} gptId={p.gptId} />;
          case "memories": return <MemoriesModal key={m.id} id={m.id} />;
          case "archived": return <ArchivedModal key={m.id} id={m.id} />;
          case "shared-links": return <SharedLinksModal key={m.id} id={m.id} />;
          case "settings": return <SettingsModal key={m.id} id={m.id} tab={p.tab} />;
          case "local": return <LocalAIModal key={m.id} id={m.id} />;
          case "compare": return <CompareModal key={m.id} id={m.id} />;
          case "upgrade": return <UpgradeModal key={m.id} id={m.id} />;
          case "confirm": return <ConfirmModal key={m.id} title={p.title} body={p.body} confirm={p.confirm} danger={p.danger} onConfirm={p.onConfirm} onClose={() => closeModal(m.id)} />;
          default: return null;
        }
      })}
    </>
  );
}
