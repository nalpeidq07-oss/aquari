import { useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../lib/icons";
import { closeModal, toast } from "../lib/ui";
import { useEffect } from "react";

interface Plan { name: string; price: string; sub: string; tag: string; features: string[]; foot: string; cta: string; current?: boolean; popular?: boolean; black?: boolean }

const PERSONAL: Plan[] = [
  { name: "Free", price: "$0", sub: "USD / month", tag: "Get started with everyday help", cta: "Your current plan", current: true,
    features: ["Chat with a capable general model", "Limited messages and file uploads", "Basic image creation", "Voice conversations in short sessions"], foot: "Usage limits apply and may change at busy times." },
  { name: "Go", price: "$8", sub: "USD / month", tag: "More room for daily questions", cta: "Upgrade to Go", black: true,
    features: ["Higher message limits than Free", "More image creation and uploads", "Longer memory of your preferences", "Early access to small new features"], foot: "Billed monthly. Cancel any time." },
  { name: "Plus", price: "$20", sub: "USD / month", tag: "Our most popular way to chat", cta: "Upgrade to Plus", popular: true,
    features: ["Access to our strongest models", "Extended thinking and deep research", "Generous image, file and voice limits", "Projects, custom GPTs and Codex tasks"], foot: "Limits are generous but not unlimited." },
  { name: "Pro", price: "$200", sub: "USD / month", tag: "For people who work with it all day", cta: "Upgrade to Pro", black: true,
    features: ["Highest limits on every model", "Longest-running research and agent tasks", "Priority speed during busy periods", "Early access to experimental tools"], foot: "Fair-use policy applies." },
];
const BUSINESS: Plan[] = [
  PERSONAL[0],
  { name: "Business", price: "$30", sub: "USD / user / month", tag: "A shared workspace for your team", cta: "Upgrade to Business", black: true,
    features: ["Everything in Plus for each seat", "Shared projects and custom GPTs", "Admin controls and usage reports", "Team data is not used for training"], foot: "Minimum of two seats." },
];

export function UpgradeModal({ id }: { id: string }) {
  const [tab, setTab] = useState<"Personal" | "Business">("Personal");
  const close = () => closeModal(id);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const plans = tab === "Personal" ? PERSONAL : BUSINESS;
  return createPortal(
    <div className="upgrade" role="dialog" aria-modal="true" aria-labelledby="up-title">
      <button className="icon-btn upgrade-close" aria-label="Close" onClick={close}><Icon name="x" size={22} /></button>
      <div className="upgrade-inner">
        <h1 id="up-title">Upgrade your plan</h1>
        <div className="seg" role="tablist">
          {(["Personal", "Business"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
        <div className={"plans n" + plans.length}>
          {plans.map((p) => (
            <div key={p.name} className={"plan" + (p.popular ? " popular" : "")}>
              <div className="plan-top">
                <h3>{p.name}</h3>
                {p.popular && <span className="badge-pop">POPULAR</span>}
              </div>
              <div className="plan-price"><span className="amt">{p.price}</span><span className="per">{p.sub}</span></div>
              <p className="plan-tag">{p.tag}</p>
              {p.current ? (
                <button className="btn outline pill full" disabled>Your current plan</button>
              ) : (
                <button className={"btn pill full " + (p.black ? "black" : "purple")} onClick={() => toast("Checkout isn't connected in this demo.", { tone: "dark" })}>{p.cta}</button>
              )}
              <ul>
                {p.features.map((f) => <li key={f}><Icon name="check" size={16} stroke={2} />{f}</li>)}
              </ul>
              <p className="plan-foot">{p.foot}</p>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
