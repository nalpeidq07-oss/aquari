import { useEffect, useState } from "react";
import { Modal } from "../components/ui";
import { Icon, Logo } from "../lib/icons";
import { closeModal, toast } from "../lib/ui";
import { copyChat, getChat, patchChat, useData } from "../lib/data";
import { Markdown, copyText } from "../components/Markdown";
import { MAX_LINK, keepShared, readShare, shareLink, type Shared } from "../lib/share";
import { navigate } from "../lib/router";
import { AttachmentChip } from "../components/Composer";

export function ShareModal({ id, chatId }: { id: string; chatId: string }) {
  const chat = useData((d) => d.chats.find((c) => c.id === chatId));
  const msgs = useData((d) => d.messages[chatId]) || [];
  const close = () => closeModal(id);
  // Built ahead of the click, so copying still counts as something the person did.
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (chat) shareLink(chat.title, msgs).then(setUrl).catch(() => setUrl(""));
  }, [chat?.title, msgs]);
  if (!chat) return null;
  const firstUser = msgs.find((m) => m.role === "user");
  const firstAsst = msgs.find((m) => m.role === "assistant");
  const mark = () => patchChat(chatId, { sharedAt: Date.now() });
  const usable = () => {
    if (!url) toast("The link isn't ready yet. Try again.");
    else if (url.length > MAX_LINK) toast("This chat is too long to share as a link.");
    else return true;
    return false;
  };
  const open = (base: string) => {
    if (!usable()) return;
    if (url.length > 2000) return toast("Too long for that site. Use Copy link instead.");
    mark();
    window.open(base + encodeURIComponent(url), "_blank", "noopener");
  };
  return (
    <Modal onClose={close} width={600} radius={24} className="share-modal" labelledBy="share-title">
      <div className="share-head">
        <h2 id="share-title">{chat.title}</h2>
        <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" size={22} /></button>
      </div>
      <div className="share-divider" />
      <div className="share-preview-wrap">
        <div className="share-preview">
          <div className="share-scale">
            {firstUser && (
              <div className="msg user">
                {firstUser.attachments?.map((a) => <div key={a.id} className="user-atts"><AttachmentChip a={a} /></div>)}
                <div className="bubble multi">{firstUser.content}</div>
              </div>
            )}
            {firstAsst && <div className="msg assistant">{firstAsst.content ? <Markdown text={firstAsst.content} /> : firstAsst.generated?.url ? <img className="md-img block" src={firstAsst.generated.url} alt="" /> : null}</div>}
          </div>
          <div className="share-fade" />
          <div className="share-brand"><Logo size={16} /> Aquari</div>
        </div>
      </div>
      <div className="share-actions">
        <button className="share-circle" onClick={() => { if (!usable()) return; mark(); copyText(url); close(); toast("Link copied!"); }}>
          <span><Icon name="link" size={24} /></span>Copy link
        </button>
        <button className="share-circle" onClick={() => open("https://twitter.com/intent/tweet?url=")}><span><Icon name="x" size={24} /></span>X</button>
        <button className="share-circle" onClick={() => open("https://www.linkedin.com/sharing/share-offsite/?url=")}><span><Icon name="external-link" size={24} /></span>LinkedIn</button>
        <button className="share-circle" onClick={() => open("https://www.reddit.com/submit?url=")}><span><Icon name="message-circle" size={24} /></span>Reddit</button>
      </div>
      <p className="share-hint">Anyone with the link can read this chat's text. It can't be unshared.</p>
    </Modal>
  );
}

/** A chat carried inside the link itself (/share/link#…). */
function LinkedChat() {
  const ready = useData((d) => d.ready);
  const [shared, setShared] = useState<Shared | null | undefined>(undefined);
  useEffect(() => {
    readShare(location.hash.slice(1)).then(setShared, () => setShared(null));
  }, []);
  return (
    <div className="share-page">
      <header className="share-page-head"><Logo size={24} /><span>Aquari</span></header>
      <div className="share-page-body">
        {shared === null ? (
          <div className="share-missing">
            <h2>This link doesn't work</h2>
            <p>It may have been cut off. Ask for it again.</p>
            <button className="btn black pill" onClick={() => navigate("/")}>Go to Aquari</button>
          </div>
        ) : shared ? (
          <div className="col">
            <h1 className="share-title">{shared.title}</h1>
            <p className="share-notice">Someone shared this conversation. Aquari hasn't checked it.</p>
            <div className="share-msgs">
              {shared.messages.map((m, i) =>
                m.role === "user" ? (
                  <div className="msg user" key={i}><div className="bubble multi">{m.content}</div></div>
                ) : (
                  <div className="msg assistant" key={i}><Markdown text={m.content} /></div>
                ),
              )}
            </div>
          </div>
        ) : null}
      </div>
      {shared && (
        <div className="share-bar">
          <button className="btn black pill big" disabled={!ready} onClick={() => navigate(`/c/${keepShared(shared)}`)}>Continue this chat</button>
          <div className="share-foot">Aquari is not affiliated with any AI model provider.</div>
        </div>
      )}
    </div>
  );
}

/** /share/link#… works anywhere; /share/:chatId (older links) only reads this browser's store. */
export function SharePage({ chatId }: { chatId: string }) {
  return chatId === "link" ? <LinkedChat /> : <LocalChat chatId={chatId} />;
}
function LocalChat({ chatId }: { chatId: string }) {
  const ready = useData((d) => d.ready);
  const chat = useData((d) => d.chats.find((c) => c.id === chatId));
  const msgs = useData((d) => d.messages[chatId]) || [];
  return (
    <div className="share-page">
      <header className="share-page-head"><Logo size={24} /><span>Aquari</span></header>
      <div className="share-page-body">
        {!ready ? null : !chat ? (
          <div className="share-missing">
            <h2>This conversation isn't available</h2>
            <p>Shared links in this demo are stored in the browser that created them.</p>
            <button className="btn black pill" onClick={() => navigate("/")}>Go to Aquari</button>
          </div>
        ) : (
          <div className="col">
            <h1 className="share-title">{chat.title}</h1>
            <p className="share-notice">This is a copy of a conversation between Aquari &amp; Anonymous.</p>
            <a className="share-report" href="#" onClick={(e) => (e.preventDefault(), toast("Thanks for your report"))}>Report conversation</a>
            <div className="share-msgs">
              {msgs.map((m) =>
                m.role === "user" ? (
                  <div className="msg user" key={m.id}>
                    {m.attachments?.map((a) => <div key={a.id} className="user-atts"><AttachmentChip a={a} /></div>)}
                    <div className="bubble multi">{m.content}</div>
                  </div>
                ) : (
                  <div className="msg assistant" key={m.id}>
                    {m.generated?.url && <img className="md-img block" src={m.generated.url} alt={m.generated.prompt} />}
                    {m.content && <Markdown text={m.content} />}
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </div>
      {chat && (
        <div className="share-bar">
          <button className="btn black pill big" onClick={() => { const id = copyChat(chatId); if (id) navigate(`/c/${id}`); }}>Continue this conversation</button>
          <div className="share-foot">Aquari is a demo app. Not affiliated with any AI model provider.</div>
        </div>
      )}
    </div>
  );
}
export { getChat };
