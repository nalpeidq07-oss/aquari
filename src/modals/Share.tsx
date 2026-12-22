import { Modal } from "../components/ui";
import { Icon, Logo } from "../lib/icons";
import { closeModal, toast } from "../lib/ui";
import { copyChat, getChat, patchChat, useData } from "../lib/data";
import { Markdown, copyText } from "../components/Markdown";
import { sharedUrl } from "../lib/actions";
import { navigate } from "../lib/router";
import { AttachmentChip } from "../components/Composer";

export function ShareModal({ id, chatId }: { id: string; chatId: string }) {
  const chat = useData((d) => d.chats.find((c) => c.id === chatId));
  const msgs = useData((d) => d.messages[chatId]) || [];
  const close = () => closeModal(id);
  if (!chat) return null;
  const firstUser = msgs.find((m) => m.role === "user");
  const firstAsst = msgs.find((m) => m.role === "assistant");
  const url = sharedUrl(chatId);
  const mark = () => patchChat(chatId, { sharedAt: Date.now() });
  const open = (base: string) => (mark(), window.open(base + encodeURIComponent(url), "_blank", "noopener"));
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
        <button className="share-circle" onClick={() => { mark(); copyText(url); close(); toast("Link copied!"); }}>
          <span><Icon name="link" size={24} /></span>Copy link
        </button>
        <button className="share-circle" onClick={() => open("https://twitter.com/intent/tweet?url=")}><span><Icon name="x" size={24} /></span>X</button>
        <button className="share-circle" onClick={() => open("https://www.linkedin.com/sharing/share-offsite/?url=")}><span><Icon name="external-link" size={24} /></span>LinkedIn</button>
        <button className="share-circle" onClick={() => open("https://www.reddit.com/submit?url=")}><span><Icon name="message-circle" size={24} /></span>Reddit</button>
      </div>
    </Modal>
  );
}

/** Public read-only page at /share/:chatId. In this client-only build it reads from the same browser's store. */
export function SharePage({ chatId }: { chatId: string }) {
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
