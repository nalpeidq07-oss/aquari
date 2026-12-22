import { Composer, ComposerFooter } from "../components/Composer";
import { Icon } from "../lib/icons";
import { ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { startChat } from "../lib/actions";
import { getGpt } from "../data/catalog";
import { useEffect, useState } from "react";
import { firstName, useUserName } from "../lib/data";

const IDEAS = [
  { icon: "square-pen", title: "Draft", prompt: "Write a project status update for my team" },
  { icon: "lightbulb", title: "Brainstorm", prompt: "Give me 10 ideas for improving customer onboarding" },
  { icon: "code", title: "Code", prompt: "Write a SQL query for monthly active users" },
  { icon: "image", title: "Create", prompt: "Draw a watercolor lighthouse at dawn" },
];
const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

/** Empty state for `/` (new chat) and `/g/:gptId` (chat with a GPT). */
export function Home({ gptId, projectId, projectName }: { gptId?: string; projectId?: string; projectName?: string }) {
  const temp = useStore(ui, (s) => s.temp);
  const draftTool = useStore(ui, (s) => s.draftTool);
  const [tool, setTool] = useState<string | null>(null);
  const gpt = getGpt(gptId);
  const first = firstName(useUserName());

  useEffect(() => {
    if (draftTool) {
      setTool(draftTool);
      ui.set({ draftTool: null });
    }
  }, [draftTool]);

  const send = (o: { text: string; attachments: any[]; tools: string[] }) => startChat({ ...o, gptId: gptId || null, projectId: projectId || null });

  return (
    <div className={"home" + (temp ? " temp" : "") + (gpt ? " gpt" : "")}>
      <div className="home-center">
        {gpt ? (
          <div className="gpt-hero">
            <img src={gpt.icon} alt="" width={64} height={64} />
            <h1>{gpt.name}</h1>
            <div className="by">By {gpt.creator}</div>
            <p>{gpt.desc}</p>
          </div>
        ) : temp ? (
          <div className="temp-hero">
            <h1>Temporary Chat</h1>
            <p>This chat won't appear in your chat history, and won't be used to train our models.</p>
          </div>
        ) : (
          <div className="hero">
            <h1 className="home-heading">{greeting()}, <b>{first}</b></h1>
            <p>What can I help you with today?</p>
          </div>
        )}
        <div className="home-composer">
          <Composer key={tool || "none"} initialTool={tool} onSend={send} menuPlacement="bottom-start" autoFocus placeholder={projectName ? `New chat in ${projectName}` : undefined} />
        </div>
        {!gpt && !temp && (
          <div className="starters ideas">
            {IDEAS.map((i) => (
              <button key={i.title} className="starter" onClick={() => startChat({ text: i.prompt, projectId: projectId || null })}>
                <span className="idea-ico"><Icon name={i.icon} size={18} /></span>
                <span className="idea-text"><b>{i.title}</b><small>{i.prompt}</small></span>
              </button>
            ))}
          </div>
        )}
        {gpt && (
          <div className="starters">
            {gpt.starters.map((s) => (
              <button key={s} className="starter" onClick={() => startChat({ text: s, gptId: gpt.id })}>
                <Icon name="message-circle" size={16} />
                <span>{s}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {temp && <ComposerFooter />}
    </div>
  );
}
