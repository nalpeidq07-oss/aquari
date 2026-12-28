import { useEffect, useState } from "react";
import { Modal, ModalHeader } from "../components/ui";
import { CONTEXTS, budget, deleteDownloads, detectHardware, listModels, load, local, needed, recommend, saveLocal, type Candidate, type Hardware, type Mode } from "../lib/local";
import { useStore } from "../lib/store";
import { matchRoute, useLocation } from "../lib/router";
import { closeModal, toast } from "../lib/ui";
import { useSelection } from "../components/ModelPicker";

const gb = (b: number) => `${(b / 1e9).toFixed(b < 10e9 ? 1 : 0)} GB`;
const k = (n: number) => `${Math.round(n / 1024)}K`;
const MEMORY = [2, 3, 4, 6, 8, 12, 16, 24, 32, 64];

export function LocalAIModal({ id }: { id: string }) {
  const route = matchRoute(useLocation().pathname);
  const { setModel } = useSelection(route.name === "chat" ? route.chatId : null);
  const [hw, setHw] = useState<Hardware>();
  const [memory, setMemory] = useState(4);
  const [mode, setMode] = useState<"auto" | Mode>("auto");
  const [models, setModels] = useState<Candidate[]>();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({});
  const loading = useStore(local, (s) => s.loading);
  const progress = useStore(local, (s) => s.progress);
  const saved = useStore(local, (s) => s.saved);

  useEffect(() => {
    detectHardware().then((h) => {
      setHw(h);
      setMemory(MEMORY.filter((x) => x <= h.memory).pop() || 2);
    });
    listModels().then((r) => {
      setModels(r.models);
      if (r.error) setError(r.error);
    });
  }, []);

  const best: Mode = hw?.webgpu ? "webgpu" : "wasm";
  const useMode: Mode = mode === "auto" ? best : mode;
  // The biggest model that fits comfortably: Bonsai packs the most model into the least memory.
  const top = hw && models?.filter((m) => needed(m, 4096) <= budget(memory, hw.mobile)).sort((a, b) => Number(b.ternary) - Number(a.ternary) || b.params - a.params)[0];

  async function use(m: Candidate) {
    const ctx = picked[m.id] || recommend(m, memory, hw!.mobile).ctx;
    const config = { ...m, ctx, mode: useMode };
    setError("");
    try {
      const got = await load(config);
      saveLocal({ ...config, mode: got });
      setModel(m.id);
      if (got !== useMode) toast("WebGPU didn't work here, so this model runs on WASM.", { tone: "dark", ms: 5000 });
      closeModal(id);
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <Modal id={id} onClose={() => closeModal(id)} width={640}>
      <ModalHeader title="Local AI" onClose={() => closeModal(id)} />
      <div className="modal-body local">
        <p>These models run on this device. Your messages stay here. Web search and images don't work with them.</p>
        {!hw ? (
          <p>Checking your device…</p>
        ) : (
          <div className="local-hw">
            <b>{hw.webgpu ? `WebGPU available${hw.gpu ? ` (${hw.gpu})` : ""}` : "No WebGPU here: models will run on WASM"}</b>
            <span>{hw.cores} CPU threads · {hw.threads ? "multi-thread WASM" : "single-thread WASM"}{hw.freeStorage ? ` · ${gb(hw.freeStorage)} free for downloads` : ""}</span>
            <label>
              <span>Memory</span>
              <select value={memory} onChange={(e) => (setMemory(Number(e.target.value)), setPicked({}))}>
                {MEMORY.map((x) => <option key={x} value={x}>{x} GB</option>)}
              </select>
            </label>
            <label>
              <span>Mode</span>
              <select value={mode} onChange={(e) => setMode(e.target.value as "auto" | Mode)}>
                <option value="auto">Recommended: {best === "webgpu" ? "WebGPU" : "WASM"}</option>
                {hw.webgpu && <option value="webgpu">WebGPU</option>}
                <option value="wasm">WASM</option>
              </select>
            </label>
            <small>Browsers only give a rough memory figure. Change it if yours is different.</small>
          </div>
        )}
        {error && <p className="local-error" role="alert">{error}</p>}
        {!models && <p>Loading models…</p>}
        {hw && models?.map((m) => {
          const rec = recommend(m, memory, hw.mobile);
          const ctx = picked[m.id] || rec.ctx;
          const tight = needed(m, ctx) > budget(memory, hw.mobile);
          const have = saved.some((x) => x.id === m.id);
          return (
            <div className="local-row" key={m.id} data-testid="local-row">
              <div className="local-name">
                <b>{m.name}</b>
                {top?.id === m.id && <em>Best for you</em>}
                <small>{m.ternary ? "Q2_0" : "Q4_K_M"} · {gb(m.size)} download · about {gb(needed(m, ctx))} memory{tight ? " · may not fit" : ""}</small>
              </div>
              <select aria-label={`Context window for ${m.name}`} value={ctx} onChange={(e) => setPicked({ ...picked, [m.id]: Number(e.target.value) })}>
                {CONTEXTS.filter((c) => c <= m.contextMax).map((c) => <option key={c} value={c}>{k(c)} context{c === rec.ctx ? " ★" : ""}</option>)}
              </select>
              <button className="btn black pill" disabled={!!loading} onClick={() => use(m)}>
                {loading === m.id ? `${Math.round(progress * 100)}%` : have ? "Use" : "Download"}
              </button>
              {loading === m.id && <progress value={progress} max={1} />}
            </div>
          );
        })}
        <p><small>★ is the recommended context window. Big downloads are best on Wi-Fi.</small></p>
        {!!saved.length && (
          <button className="btn pill" disabled={!!loading} onClick={() => deleteDownloads().then(() => toast("Downloads deleted"), () => toast("Couldn't delete. Clear this site's data in your browser."))}>
            Delete downloaded models
          </button>
        )}
      </div>
    </Modal>
  );
}
