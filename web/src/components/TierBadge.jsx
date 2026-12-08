import React from "react";

/**
 * Maps arbitrary backend tier strings or canonical names to
 * "Proven" | "Estimate" | "Exposure".
 */
export function normalizeTier(tier) {
  const s = String(tier || "").toLowerCase();
  if (s === "exposure" || s === "risk" || s.includes("exposure") || s.includes("risk") || s.includes("conduct")) {
    return "Exposure";
  }
  if (s === "proven" || s === "proven (holdout)") {
    return "Proven";
  }
  return "Estimate";
}

export default function TierBadge({ tier = "Estimate", label, title }) {
  const kind = normalizeTier(tier);
  const cls =
    kind === "Proven"
      ? "tier-badge tier-proven"
      : kind === "Exposure"
        ? "tier-badge tier-exposure"
        : "tier-badge tier-estimate";

  return (
    <span className={cls} title={title || kind}>
      {label || kind}
    </span>
  );
}
