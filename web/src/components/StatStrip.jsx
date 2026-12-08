import React from "react";
import TierBadge from "./TierBadge.jsx";

/**
 * Up to 3 headline stats above the fold (Rule 2).
 * Each item: { label, value, tier?, range? }
 */
export default function StatStrip({ items = [] }) {
  const capped = items.slice(0, 3);
  if (capped.length === 0) return null;

  return (
    <section
      className={`stat-strip stat-cols-${capped.length}`}
      aria-label="Key metrics"
    >
      {capped.map((item) => (
        <div key={item.label} className="stat-card">
          <div className="stat-label">{item.label}</div>
          <div className="stat-val-row">
            <span className="stat-value">{item.value}</span>
            {item.tier ? <TierBadge tier={item.tier} /> : null}
          </div>
          {item.range ? <div className="stat-range">{item.range}</div> : null}
        </div>
      ))}
    </section>
  );
}
