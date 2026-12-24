import { useEffect, useRef, useState } from "react";
import { Modal, ModalHeader } from "../components/ui";
import { Markdown } from "../components/Markdown";
import { FILE_HINT, streamChat } from "../lib/ai";
import { catalog, companyName, getModel, preferred } from "../lib/models";
import { useStore } from "../lib/store";
import { closeModal } from "../lib/ui";

/** One question, up to three models side by side. Answers aren't saved to history. */
export function CompareModal({ id }: { id: string }) {
  const models = useStore(catalog, (s) => s.models);
  const [picks, setPicks] = useState(() => [preferred("gpt-6-luna").id, preferred("claude-haiku-5-5").id, ""]);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<string[]>(["", "", ""]);
  const [busy, setBusy] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  async function run() {
    if (!question.trim() || busy) return;
    const ctrl = (stop.current = new AbortController());
    setBusy(true);
    setAnswers(["", "", ""]);
    const set = (i: number, text: string) => setAnswers((a) => a.map((x, k) => (k === i ? text : x)));
    await Promise.all(picks.map(async (pick, i) => {
      if (!pick) return;
      const m = getModel(pick);
      let text = "";
      try {
        await streamChat({ model: m.id, messages: [{ role: "system", content: `You are ${m.name}\n\n${FILE_HINT}` }, { role: "user", content: question }], signal: ctrl.signal, onText: (t) => set(i, (text += t)), onReasoning() {} });
      } catch (e: any) {
        if (!ctrl.signal.aborted) set(i, text + "\n\n**Error:** " + (e?.message || "This model couldn't answer."));
      }
    }));
    setBusy(false);
  }

  return (
    <Modal id={id} onClose={() => closeModal(id)} width={960}>
      <ModalHeader title="Compare models" onClose={() => closeModal(id)} />
      <div className="modal-body compare">
        <div className="compare-ask">
          <textarea value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask all of them the same thing" rows={2} aria-label="Question" />
          <button className="btn black pill" disabled={busy || !question.trim()} onClick={run}>{busy ? "Answering…" : "Compare"}</button>
        </div>
        <p className="compare-note">Each answer is a separate request on your Puter credit.</p>
        <div className="compare-cols">
          {picks.map((pick, i) => (
            <div className="compare-col" key={i}>
              <select value={pick} aria-label={`Model ${i + 1}`} disabled={busy} onChange={(e) => setPicks(picks.map((x, k) => (k === i ? e.target.value : x)))}>
                <option value="">No model</option>
                {models.map((m) => <option key={m.id} value={m.id}>{companyName(m.company)} · {m.name}</option>)}
              </select>
              {answers[i] && <Markdown text={answers[i]} />}
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
