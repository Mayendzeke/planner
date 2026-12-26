import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, CheckCircle2, Sparkles, X } from "lucide-react";
import { JANUARY_ACCESS_PROMOTION_END_LOCAL_LABEL } from "../lib/accessPromotion";
import "./access-promotion-notice.css";

export default function AccessPromotionNotice({
  ownerId,
  visible,
  theme,
}: {
  ownerId: string | null;
  visible: boolean;
  theme: "dark" | "light";
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!visible || !ownerId) {
      setOpen(false);
      return;
    }
    try {
      setOpen(localStorage.getItem("studyspace:jan-2027-promotion-dismissed:" + ownerId) !== "1");
    } catch {
      setOpen(true);
    }
  }, [ownerId, visible]);

  function dismiss() {
    if (ownerId) {
      try { localStorage.setItem("studyspace:jan-2027-promotion-dismissed:" + ownerId, "1"); } catch { /* Dismiss for this session if storage is unavailable. */ }
    }
    setOpen(false);
  }

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="access-promotion-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <section className={"access-promotion-dialog " + (theme === "light" ? "access-promotion-light" : "access-promotion-dark")} role="dialog" aria-modal="true" aria-labelledby="access-promotion-title">
        <button type="button" className="access-promotion-close" aria-label="Close promotion notice" onClick={dismiss}><X size={18}/></button>
        <div className="access-promotion-mark"><Sparkles size={24}/></div>
        <span className="access-promotion-eyebrow">STUDY SPACE · JANUARY OPEN ACCESS</span>
        <h2 id="access-promotion-title">Your learning space is open.</h2>
        <p className="access-promotion-lead">Enjoy the full Study Space learning experience at no charge through <strong>{JANUARY_ACCESS_PROMOTION_END_LOCAL_LABEL}, 23:59 (Eswatini time)</strong>.</p>
        <div className="access-promotion-includes">
          <span><CheckCircle2 size={16}/> Learning resources and Reading Library</span>
          <span><CheckCircle2 size={16}/> Study tools, assessments and learning labs</span>
          <span><CheckCircle2 size={16}/> Games, progress and learning activities</span>
        </div>
        <p className="access-promotion-footnote"><CalendarDays size={15}/> Complimentary access ends automatically on 1 February 2027. Your account must remain active and meet normal age, consent and safeguarding requirements; content remains matched to its approved age group.</p>
        <button type="button" className="access-promotion-continue" onClick={dismiss}>Continue learning</button>
      </section>
    </div>,
    document.body,
  );
}
