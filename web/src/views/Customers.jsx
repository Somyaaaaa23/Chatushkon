import React, { useMemo, useState } from "react";
import { Bar, LineChart } from "../charts.jsx";
import { DetailPanel, EmptyState, HowWeKnow, PageHeader, StatStrip, TierBadge } from "../components/index.js";
import { inr } from "../util.js";

const PICK_MONTHS = [12, 24, 36, 48, 60];

const SEGMENT_META = [
  {
    key: "Persuadable",
    label: "Persuadable",
    color: "#434D20",
    tip: "Likely to lapse, and the voucher shifts them into returning.",
  },
  {
    key: "Sure thing",
    label: "Sure thing",
    color: "#9FA881",
    tip: "High baseline return — no voucher needed.",
  },
  {
    key: "No measurable effect",
    label: "No measurable effect",
    color: "#F1CFE1",
    tip: "Uncertain treatment effect (95% confidence interval crosses zero).",
  },
  {
    key: "Do not disturb",
    label: "Do not disturb",
    color: "#E9839D",
    tip: "Upper 95% uplift confidence bound is negative — do not send offers.",
  },
];

function shortDate(iso) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function shortOfferName(offer) {
  if (!offer) return "—";
  return offer.split(":")[0].trim();
}

export default function Customers({ data, done, markDone }) {
  const ch = data.churn;
  const m = ch.model;
  const p = ch.pilot;
  const v = ch.value;
  const seg = ch.segments || {};
  const fbOut = ch.feedback_outcomes || {};

  const [store, setStore] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [selMonth, setSelMonth] = useState(36);

  const filtered = useMemo(
    () => (ch.call_list || []).filter((c) => !store || c.store_id === store),
    [ch.call_list, store]
  );

  const visibleRows = showAll ? filtered : filtered.slice(0, 5);
  const selected = useMemo(
    () => (selectedId ? filtered.find((c) => c.customer_id === selectedId) || null : null),
    [filtered, selectedId]
  );

  const stores = useMemo(
    () => [...new Set((ch.call_list || []).map((c) => c.store_id))].sort((a, b) => a - b),
    [ch.call_list]
  );

  const weeklyTarget = Math.min(25, filtered.length);
  const pageTitle = `Call ${weeklyTarget} customers this week`;

  const statItems = [
    {
      label: "Persuadable due in 60 days",
      value: String(seg.Persuadable ?? 101),
      range: `of ${m.uplift_eligible_count ?? 639} uplift-eligible`,
    },
    {
      label: "Offer lift for them",
      value: `+${Math.round(p.lift_top30_by_model_pts)} pts`,
      tier: "Proven",
      range: `range +${Math.round(p.lift_top30_ci_low_pts)} to +${Math.round(p.lift_top30_ci_high_pts)}`,
    },
    {
      label: "Suppressed",
      value: String(m.suppressed_total ?? 180),
      range: "no consent or open complaint",
    },
  ];

  const eligTotal = m.uplift_eligible_count || Object.values(seg).reduce((a, b) => a + b, 0) || 1;
  const segItems = SEGMENT_META.filter((s) => seg[s.key] !== undefined);

  // Charts strictly inside HowWeKnow
  const qiniSeries = (ch.qini_curve || []).length
    ? [
        {
          name: "Uplift model",
          label: "Model",
          color: "#434D20",
          width: 3,
          points: ch.qini_curve.map((x) => ({ x: x.pct_targeted, y: x.model_inc_per_100 })),
        },
        {
          name: "Random (AUUC = 0.00)",
          label: "Random",
          color: "#E5E0DE",
          width: 2,
          dim: true,
          points: ch.qini_curve.map((x) => ({ x: x.pct_targeted, y: x.random_inc_per_100 })),
        },
      ]
    : [];

  const curveEntries = Object.entries(ch.survival_curves || {});
  const curves = curveEntries.map(([name, pts], i) => ({
    name,
    label: i === 0 ? "Standard" : "Extended",
    color: i === 0 ? "#434D20" : "#E9839D",
    width: 3,
    points: pts.map((q) => ({ x: q.month, y: q.still_with_us })),
  }));
  const stdAtMonth = curveEntries[0]?.[1].find((q) => q.month === selMonth)?.still_with_us;
  const extAtMonth = curveEntries[1]?.[1].find((q) => q.month === selMonth)?.still_with_us;

  return (
    <div>
      <PageHeader
        title={pageTitle}
        subtitle="They are likely to lapse and the offer changes their mind."
      />

      {/* 3 Headline numbers */}
      <StatStrip items={statItems} />

      {/* Slim segment bar (counts as labels underneath with hover/focus tooltips) */}
      <section className="cust-seg-card" aria-label="Uplift segments among eligible customers">
        <div className="cust-seg-track">
          {segItems.map((s) => (
            <div
              key={s.key}
              title={`${s.label} (${seg[s.key]}): ${s.tip}`}
              style={{
                width: `${(seg[s.key] / eligTotal) * 100}%`,
                background: s.color,
              }}
            />
          ))}
        </div>
        <div className="cust-seg-labels">
          {segItems.map((s) => (
            <span key={s.key} className="cust-seg-item" tabIndex={0} title={s.tip}>
              <span className="cust-seg-swatch" style={{ background: s.color }} aria-hidden="true" />
              <span>{s.label}</span>
              <strong className="tnum">{seg[s.key]}</strong>
            </span>
          ))}
        </div>
      </section>

      {/* Main Call List (+ optional DetailPanel on row click) */}
      <div className={`cust-main-split ${selected ? "has-detail" : ""}`}>
        <section className="card" style={{ padding: "16px 24px" }} aria-label="Call list">
          <div className="cust-list-head">
            <h2 className="h-sec" style={{ margin: 0 }}>Call list</h2>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span className="cap">Store</span>
              <select
                id="cl-store"
                aria-label="Filter customers by store"
                className="persona-select"
                value={store}
                onChange={(e) => {
                  setStore(Number(e.target.value));
                  setShowAll(false);
                  setSelectedId(null);
                }}
              >
                <option value={0}>All stores</option>
                {stores.map((s) => (
                  <option key={s} value={s}>Store {s}</option>
                ))}
              </select>
            </label>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No customers due at this store"
              description="Switch back to All stores to inspect the full weekly queue."
            />
          ) : (
            <>
              {/* Desktop 5-column table */}
              <div className="cust-table-desktop tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Why</th>
                      <th>Offer</th>
                      <th>Contact by</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((c) => {
                      const id = `call-${c.customer_id}`;
                      const isDone = !!done[id];
                      const isSel = selected?.customer_id === c.customer_id;
                      return (
                        <tr
                          key={c.customer_id}
                          className={`cust-tr ${isSel ? "on" : ""} ${isDone ? "is-done" : ""}`}
                          onClick={() => setSelectedId(c.customer_id)}
                        >
                          <td>
                            <strong>{c.customer_id}</strong> · {c.store}
                          </td>
                          <td>{c.reasons?.[0]?.text || "—"}</td>
                          <td>{shortOfferName(c.offer)}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{shortDate(c.contact_by)}</td>
                          <td className="num" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className={isDone ? "btn-sec sm" : "btn-pri"}
                              onClick={() => markDone(id, "called")}
                            >
                              {isDone ? "Called · undo" : "Mark called"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list (< 600px) */}
              <div className="cust-cards-mobile">
                {visibleRows.map((c) => {
                  const id = `call-${c.customer_id}`;
                  const isDone = !!done[id];
                  const isSel = selected?.customer_id === c.customer_id;
                  return (
                    <div
                      key={c.customer_id}
                      role="button"
                      tabIndex={0}
                      className={`cust-m-card ${isSel ? "on" : ""} ${isDone ? "is-done" : ""}`}
                      onClick={() => setSelectedId(c.customer_id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(c.customer_id);
                        }
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <strong style={{ fontSize: 15 }}>{c.customer_id} · {c.store}</strong>
                        <span className="cap tnum">{shortDate(c.contact_by)}</span>
                      </div>
                      <div style={{ fontSize: 15, color: "var(--ink-2)" }}>
                        {c.reasons?.[0]?.text || "—"}
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={isDone ? "btn-sec sm" : "btn-pri"}
                          onClick={() => markDone(id, "called")}
                        >
                          {isDone ? "Called · undo" : "Mark called"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filtered.length > 5 && (
                <div style={{ marginTop: 12 }}>
                  <button type="button" className="btn-txt" onClick={() => setShowAll((s) => !s)}>
                    {showAll ? "Show top 5" : `Show all (${filtered.length})`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* DetailPanel on row click */}
        <DetailPanel
          open={!!selected}
          onClose={() => setSelectedId(null)}
          title={selected ? `${selected.customer_id} · ${selected.store}` : ""}
          subtitle={selected ? `${selected.segment_vehicle} · ${selected.vehicle_id}` : ""}
        >
          {selected && (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, paddingBottom: 12, borderBottom: "1px solid var(--border)" }}>
                <div>
                  <div className="cap">Risk</div>
                  <strong className="tnum">{Math.round(selected.risk * 100)}%</strong>
                </div>
                <div>
                  <div className="cap">Offer lift</div>
                  <strong className="tnum" style={{ color: "var(--primary)" }}>+{Math.round(selected.uplift * 100)} pts</strong>
                </div>
                <div>
                  <div className="cap">Due date</div>
                  <strong className="tnum">{shortDate(selected.due)}</strong>
                </div>
                <div>
                  <div className="cap">Visit history</div>
                  <strong className="tnum">{selected.warranty_active ? "In warranty" : "Post-warranty"} · {selected.distance_km} km</strong>
                </div>
              </div>

              <div>
                <h3 className="h-card" style={{ marginBottom: 4 }}>Why at risk</h3>
                <ol className="ds-reasons">
                  {(selected.reasons || []).slice(0, 3).map((r) => (
                    <li key={r.feature + r.text}>{r.text}</li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="h-card" style={{ marginBottom: 4 }}>Why the offer works</h3>
                <p style={{ margin: 0, fontSize: 15, color: "var(--ink-2)" }}>{selected.why_offer_works}</p>
              </div>

              <div className="act-box" style={{ marginBottom: 0 }}>
                <strong>Offer ({selected.preferred_channel}):</strong>
                <span>{selected.offer}</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <button
                  type="button"
                  className={done[`call-${selected.customer_id}`] ? "btn-sec" : "btn-pri"}
                  onClick={() => markDone(`call-${selected.customer_id}`, "called")}
                >
                  {done[`call-${selected.customer_id}`] ? "Called · undo" : "Mark called"}
                </button>
                <button type="button" className="btn-txt muted" onClick={() => setSelectedId(null)}>
                  Close
                </button>
              </div>

              <details className="act-evidence" style={{ marginBottom: 0 }}>
                <summary>Evidence</summary>
                <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                  <div className="tnum">
                    Uplift 95% CI: +{Math.round(selected.uplift_ci_low * 100)} to +{Math.round(selected.uplift_ci_high * 100)} pts
                  </div>
                  <div className="tnum" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span>Expected net gain: {inr(selected.expected_gain_1visit)} / 1 visit · {inr(selected.expected_gain)} / 2.13 visits</span>
                    <TierBadge tier="Estimate" />
                  </div>
                  <div>{selected.timing_reason}</div>
                </div>
              </details>
            </div>
          )}
        </DetailPanel>
      </div>

      {/* Collapsed HowWeKnow: pilot holdout bars with CI, Qini curve, KM survival, Cox hazards, value formula */}
      <HowWeKnow title="How we know">
        <div className="two-col">
          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>
              Pilot holdout return rates (95% lift CI: +{p.lift_top30_ci_low_pts.toFixed(1)} to +{p.lift_top30_ci_high_pts.toFixed(1)} pts)
            </h3>
            <Bar label="Offer group (all)" value={p.return_rate_offer} max={100} fmt={(x) => `${x.toFixed(1)}%`} tone="acc" />
            <Bar label="Holdout group (all)" value={p.return_rate_holdout} max={100} fmt={(x) => `${x.toFixed(1)}%`} />
            <Bar label="Post-warranty offer" value={p.return_rate_offer_post_warranty} max={100} fmt={(x) => `${x.toFixed(1)}%`} tone="acc" />
            <Bar label="Post-warranty holdout" value={p.return_rate_holdout_post_warranty} max={100} fmt={(x) => `${x.toFixed(1)}%`} />

            <h3 className="h-card" style={{ margin: "16px 0 6px" }}>Value formula &amp; voucher cost</h3>
            <div className="tnum" style={{ display: "grid", gap: 4 }}>
              <div>Post-warranty visit margin {inr(v.gross_per_post_warranty_visit)} − voucher cost {inr(v.voucher_cost_per_redemption)}</div>
              <div>Targeted ({v.persuadables_per_month}/mo): {inr(v.net_1visit_per_month)}/mo (1 visit) to {inr(v.targeted_value_per_month)}/mo ({v.km_decayed_visits} visits · CI {inr(v.targeted_value_ci_low)} to {inr(v.targeted_value_ci_high)})</div>
              <div>Blanket offer ({v.blanket_customers_per_month}/mo): {inr(v.blanket_net_1visit_per_month)}/mo (1 visit)</div>
              <div>Closed-loop feedback: {fbOut.called_total || 0} called · {fbOut.returned || 0} returned · {fbOut.no_return || 0} lapsed</div>
            </div>
          </div>

          <div>
            {qiniSeries.length > 0 && (
              <>
                <h3 className="h-card" style={{ marginBottom: 6 }}>Held-out Qini curve (AUUC excess +{p.auuc_excess})</h3>
                <LineChart
                  series={qiniSeries}
                  height={200}
                  xTicks={[0, 20, 40, 60, 80, 100]}
                  xFmt={(x) => `${x}%`}
                  yFmt={(y) => `+${y.toFixed(1)}`}
                  note="Incremental returns vs random targeting"
                />
              </>
            )}
          </div>
        </div>

        <div className="two-col" style={{ marginTop: 12 }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
              <h3 className="h-card" style={{ margin: 0 }}>Kaplan–Meier owner survival</h3>
              <div className="seg">
                {PICK_MONTHS.map((mo) => (
                  <button key={mo} type="button" className={selMonth === mo ? "on" : ""} onClick={() => setSelMonth(mo)}>
                    {mo}m
                  </button>
                ))}
              </div>
            </div>
            <div className="cap" style={{ marginBottom: 6 }}>
              Month {selMonth}: {stdAtMonth}% standard vs {extAtMonth}% extended warranty
            </div>
            <LineChart
              series={curves}
              height={210}
              yDomain={[0, 100]}
              xTicks={[0, 12, 24, 36, 48, 60, 72, 84]}
              xFmt={(mo) => `${mo}m`}
              yFmt={(val) => `${Math.round(val)}%`}
              refLines={[{ x: 36, label: "3 yr", short: "3y" }, { x: 60, label: "5 yr", short: "5y" }]}
              note="Service retention curves"
            />
          </div>

          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>Cox proportional hazards (churn drivers)</h3>
            {(ch.hazards || []).map((h) => (
              <div key={h.factor} className="seg-card-row">
                <span>{h.factor}</span>
                <strong className="tnum" style={{ color: h.hazard_ratio > 1 ? "var(--estimate)" : "var(--primary)" }}>
                  {h.hazard_ratio > 1
                    ? `+${((h.hazard_ratio - 1) * 100).toFixed(0)}% hazard`
                    : `−${((1 - h.hazard_ratio) * 100).toFixed(0)}% hazard`}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </HowWeKnow>
    </div>
  );
}
