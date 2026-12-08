import React from "react";
import { inr, fmtMoneyUnit, fmtQ } from "../util.js";
import TierBadge from "./TierBadge.jsx";

/**
 * Shared ActionCard:
 * - title, up to 3 numbered reasons (or one-line why), one-line what-if, rupee + TierBadge, owner
 * - primary action button, optional secondary "Preview in T1" button
 * - collapsed Evidence drawer (Rule 3)
 * - `embedded={true}` renders cleanly inside a parent card/panel with no nested card border (Rule 7)
 */
export default function ActionCard({
  card,
  title,
  why,
  reasons,
  whatIf,
  rupees,
  rupeeUnit,
  tier,
  owner,
  done = false,
  onDone,
  onPrimary,
  primaryLabel,
  onPreview,
  previewLabel = "Preview in T1",
  evidence,
  compact = false,
  embedded = false,
}) {
  const c = card || {};
  const cardId = c.id || c.ref || title;
  const resolvedTitle = title || c.title || c.short || "Action";
  const resolvedReasons = (reasons || c.reasons || []).slice(0, 3);
  const resolvedWhy = why ?? c.why ?? (resolvedReasons.length === 0 ? (c.headline || "") : "");
  const resolvedWhatIf = whatIf ?? c.what_if ?? "";
  const resolvedOwner = owner || c.owner || "Store manager";
  const resolvedRupees = rupees ?? c.rupees ?? c.rupee_gap_per_month;
  const resolvedUnit = rupeeUnit || c.rupee_unit || "/mo";
  const resolvedTier =
    tier ||
    (c.risk || c.proof_tier === "Exposure" || c.rupee_unit === "service risk" || c.rupee_unit === "conduct review"
      ? "Exposure"
      : c.proof_tier || "Estimate");

  const ev = evidence || c.evidence_summary || c.evidence || {};
  const rawNote = c.raw_note;
  const actionText = c.action || c.text;
  const hasEvidence = !!rawNote || Object.keys(ev).length > 0;

  const rupeeText =
    c.rupee_label ||
    (resolvedRupees !== null && resolvedRupees !== undefined && resolvedRupees > 0
      ? fmtMoneyUnit(resolvedRupees, resolvedUnit) || inr(resolvedRupees)
      : null);

  const handlePrimary = () => {
    if (onPrimary) onPrimary(cardId);
    else if (onDone) onDone(cardId);
  };

  return (
    <article className={`ds-action-card ${embedded ? "embedded" : ""} ${done ? "is-done" : ""}`}>
      <div className="ds-action-top">
        <div style={{ minWidth: 0, flex: "1 1 200px" }}>
          <h3 className="h-card" style={{ marginBottom: 4 }}>{resolvedTitle}</h3>
          {resolvedWhy && <p className="ds-action-why" style={{ fontSize: 15 }}>{resolvedWhy}</p>}
        </div>

        <div className="ds-action-rupee">
          {rupeeText && <span className="ds-action-amt">{rupeeText}</span>}
          <TierBadge tier={resolvedTier} />
        </div>
      </div>

      {resolvedReasons.length > 0 && (
        <ol className="ds-reasons">
          {resolvedReasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      )}

      {resolvedWhatIf && (
        <p className="ds-whatif">{resolvedWhatIf}</p>
      )}

      {!compact && (actionText || onPrimary || onDone || onPreview) && (
        <div className="ds-action-foot">
          <div style={{ minWidth: 0, flex: "1 1 180px" }}>
            <div className="cap">Owner: {resolvedOwner}</div>
            {actionText && (
              <div style={{ fontSize: 15, color: "var(--ink)", marginTop: 2 }}>
                {actionText}
              </div>
            )}
          </div>

          <div className="ds-action-btns">
            {onPreview && (
              <button
                type="button"
                className="btn-sec sm"
                onClick={() => onPreview({ ...c, title: resolvedTitle, why: resolvedWhy || resolvedReasons[0], owner: resolvedOwner, rupees: resolvedRupees, rupee_unit: resolvedUnit, text: actionText })}
              >
                {previewLabel}
              </button>
            )}
            {(onPrimary || onDone) && (
              <button
                type="button"
                className={done ? "btn-sec sm" : "btn-pri"}
                onClick={handlePrimary}
              >
                {primaryLabel || (done ? "Sent · Undo" : "Send to owner")}
              </button>
            )}
          </div>
        </div>
      )}

      {hasEvidence && (
        <details className="act-evidence" style={{ marginBottom: 0 }}>
          <summary>Evidence</summary>
          <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
            {rawNote && <div>• {rawNote}</div>}
            {Object.keys(ev).length > 0 && (
              <div className="tnum" style={{ fontSize: 14 }}>
                {Object.entries(ev)
                  .map(([k, v]) => (k.startsWith("q_") && typeof v === "number" ? `${k}: ${fmtQ(v)}` : `${k}: ${v}`))
                  .join(" · ")}
              </div>
            )}
          </div>
        </details>
      )}
    </article>
  );
}
