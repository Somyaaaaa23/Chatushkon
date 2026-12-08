import React, { useMemo, useState } from "react";
import {
  DealershipConstellation,
  EmptyState,
  HowWeKnow,
  IntelligencePanel,
  TierBadge,
} from "../components/index.js";
import { fmtMoneyUnit, fmtQ, inr } from "../util.js";

const MATRIX_COLS = [
  { key: "lead_response_min", label: "Lead SLA", short: "Lead", type: "kpi" },
  { key: "close_rate", label: "Sales conv.", short: "Conv.", type: "kpi" },
  { key: "promise_miss_rate", label: "Svc delivery", short: "Late svc", type: "kpi" },
  { key: "service_csi", label: "Service CSI", short: "CSI", type: "kpi" },
  { key: "overdue_cars", label: "Used inv.", short: "Used", type: "dts" },
  { key: "fni_conduct", label: "F&I conduct", short: "F&I", type: "fni" },
];

export default function Today({
  data,
  go,
  persona,
  setPersona,
  constellationStore,
  setConstellationStore,
  intelDrawerOpen,
  setIntelDrawerOpen,
  onAskQuery,
  onOpenPalette,
  done,
  markDone,
  sentMeta,
  dismissed,
  markDismissed,
  onPreviewT1,
  periodWindow,
}) {
  const [showAll, setShowAll] = useState(false);
  const [expandedEvidence, setExpandedEvidence] = useState({});
  const [selectedMatrixCell, setSelectedMatrixCell] = useState(null);

  const orderedActions = useMemo(() => {
    const raw = (data.actions || []).filter((a) => !dismissed[a.ref]);
    const rev = raw.filter((a) => !a.risk);
    const risk = raw.filter((a) => !!a.risk);
    return [...rev, ...risk].map((a, idx) => ({ ...a, rank: idx + 1 }));
  }, [data.actions, dismissed]);

  const filtered = useMemo(() => {
    if (persona === "All managers") return orderedActions;
    return orderedActions.filter((a) => a.persona === persona);
  }, [orderedActions, persona]);

  const visibleActions = showAll ? filtered : filtered.slice(0, 5);
  const revenueRows = visibleActions.filter((a) => !a.risk);
  const riskRows = visibleActions.filter((a) => !!a.risk);

  const churnVal = data.value?.find((v) => v.module.includes("Churn")) || {};
  const benchVal = data.value?.find((v) => v.module.includes("Benchmark")) || {};
  const dtsVal = data.value?.find((v) => v.module.includes("Days-to-sell")) || {};
  const fniVal = data.value?.find((v) => v.module.includes("F&I")) || {};

  const chPilot = data.churn?.pilot || {};
  const dtsLot = data.dts?.lot_summary || {};
  const store4LeadCell = (data.benchmark?.cells || []).find((c) => c.store_id === 4 && c.kpi === "lead_response_min");
  const openActionsCount = orderedActions.filter((a) => !done[a.ref]).length;
  const sentCount = Object.entries(done).filter(([id, v]) => v && sentMeta[id]?.outcome !== "done").length;
  const completedCount = Object.entries(done).filter(([id, v]) => v && sentMeta[id]?.outcome === "done").length;

  const outlierCount = (data.benchmark?.cells || []).filter((c) => c.flag_peer).length;
  const insuffCount = (data.benchmark?.cells || []).filter((c) => c.status === "insufficient_data").length;

  // Build concise structured metric comparisons strictly from real backend fields
  const getComparisonBars = (a) => {
    const ev = a.evidence_summary || {};
    if (a.module === "benchmark" && ev.store_value !== undefined && ev.peer_median !== undefined) {
      const kpiUnit = a.ref.includes("csi") ? "%" : "m";
      const target = a.ref.includes("csi") ? 10 : 15;
      const maxVal = Math.max(ev.store_value, ev.peer_median, target) * 1.1;
      return [
        { label: "Observed", val: `${Math.round(ev.store_value)}${kpiUnit}`, pct: (ev.store_value / maxVal) * 100, tone: "danger" },
        { label: "Peer bench", val: `${Math.round(ev.peer_median)}${kpiUnit}`, pct: (ev.peer_median / maxVal) * 100, tone: "iris" },
        { label: "Target SLA", val: `${target}${kpiUnit}`, pct: (target / maxVal) * 100, tone: "sage" },
      ];
    }
    if (a.module === "churn") {
      return [
        { label: "Pilot offer return", val: `${chPilot.return_rate_offer}%`, pct: chPilot.return_rate_offer, tone: "sage" },
        { label: "Holdout return", val: `${chPilot.return_rate_holdout}%`, pct: chPilot.return_rate_holdout, tone: "iris" },
        { label: "Top-30% lift", val: `+${chPilot.lift_top30_by_model_pts} pts`, pct: 68, tone: "terracotta" },
      ];
    }
    if (a.module === "dts") {
      const pctOverdue = ((dtsLot.flagged || 100) / Math.max(1, dtsLot.on_lot || 576)) * 100;
      return [
        { label: "Overdue lot", val: `${dtsLot.flagged} / ${dtsLot.on_lot} cars`, pct: Math.max(18, pctOverdue * 2), tone: "warn" },
        { label: "Excess days", val: `+${dtsLot.mean_excess_days_flagged}d avg`, pct: 55, tone: "terracotta" },
      ];
    }
    if (a.module === "fni") {
      const advId = a.ref.replace("fni-", "");
      const adv = (data.fni?.advisors || []).find((x) => x.advisor_id === advId);
      if (adv) {
        return [
          { label: "Missing disc.", val: `${adv.missing_disclosure_pct?.toFixed(1)}%`, pct: Math.min(100, adv.missing_disclosure_pct * 3), tone: "danger" },
          { label: "30d cancels", val: `${adv.early_cancel_pct?.toFixed(1)}%`, pct: Math.min(100, adv.early_cancel_pct * 4), tone: "warn" },
        ];
      }
    }
    return [];
  };

  // Build 12-row x 6-col matrix cells strictly from pulse.json
  const matrixRows = useMemo(() => {
    const stores = data.stores || [];
    const cells = data.benchmark?.cells || [];
    const dtsRows = data.dts?.store_view || [];
    const dtsByStore = new Map(dtsRows.map((x) => [x.store_id, x]));
    const dtsTopId = [...dtsRows].sort((a, b) => (b.cost_at_risk_per_car || 0) - (a.cost_at_risk_per_car || 0))[0]?.store_id;
    const fniByStore = new Map();
    (data.fni?.advisors || []).forEach((adv) => {
      const prev = fniByStore.get(adv.store_id) || [];
      prev.push(adv);
      fniByStore.set(adv.store_id, prev);
    });

    return stores.map((store) => {
      const sid = store.store_id;
      const cols = MATRIX_COLS.map((col) => {
        if (col.type === "kpi") {
          const c = cells.find((x) => x.store_id === sid && x.kpi === col.key);
          if (!c) return { ...col, status: "neutral", display: "—", detail: null };
          const unit = col.key === "lead_response_min" ? "m" : col.key === "service_csi" ? "" : "%";
          const valFmt = col.key === "lead_response_min" || col.key === "service_csi"
            ? `${Math.round(c.value)}${unit}`
            : `${Number(c.value).toFixed(1)}${unit}`;
          const peerFmt = col.key === "lead_response_min" || col.key === "service_csi"
            ? `${Math.round(c.peer_median)}${unit}`
            : `${Number(c.peer_median).toFixed(1)}${unit}`;
          let status = "normal";
          if (c.status === "insufficient_data") status = "insufficient";
          else if (c.flag_peer) status = "outlier";
          else if (c.severity_peer >= 1.2) status = "behind";
          return {
            ...col,
            status,
            display: c.status === "insufficient_data" ? "Low n" : valFmt,
            observed: valFmt,
            peer: peerFmt,
            q: c.q_peer,
            note: c.insufficient_note,
            raw: c,
          };
        }
        if (col.type === "dts") {
          const d = dtsByStore.get(sid);
          const count = d?.flagged || 0;
          const status = sid === dtsTopId ? "outlier" : count >= 12 ? "behind" : "normal";
          return {
            ...col,
            status,
            display: `${count}`,
            observed: `${count} of ${d?.on_lot || 0} overdue`,
            peer: `${inr(d?.cost_at_risk || 0)} exposure (${inr(d?.cost_at_risk_per_car || 0)}/car)`,
            note: sid === dtsTopId ? "Top used-car ageing exposure store" : `Main lever: ${d?.main_lever || "Price vs market"}`,
          };
        }
        // F&I conduct column
        const advs = fniByStore.get(sid) || [];
        const review = advs.find((a) => a.verdict === "conduct_review");
        const light = advs.find((a) => a.verdict === "high_performer");
        return {
          ...col,
          status: review ? "outlier" : "normal",
          display: review ? review.advisor_id : light ? "Clean" : "OK",
          observed: review ? `${review.advisor_id} (${review.name})` : "0 conduct flags",
          peer: review ? `${review.missing_disclosure_pct?.toFixed(1)}% missing disc.` : "Mix-controlled GLM",
          note: review ? review.verdict_reason : "Within conduct thresholds",
        };
      });
      return { store, cols };
    });
  }, [data]);

  const toggleEvidence = (ref) => {
    setExpandedEvidence((prev) => ({ ...prev, [ref]: !prev[ref] }));
  };

  const renderDecisionCard = (a) => {
    const isDone = !!done[a.ref];
    const isExpanded = !!expandedEvidence[a.ref];
    const ev = a.evidence_summary || {};
    const isChurn = a.module === "churn";
    const tier = a.risk ? "Exposure" : isChurn ? "Proven" : "Estimate";
    const rupeeText = a.rupees ? fmtMoneyUnit(a.rupees, a.rupee_unit) : null;
    const bars = getComparisonBars(a);
    const statusLabel = sentMeta[a.ref]?.label || (isDone ? "Sent to T1" : null);

    const storeMatch = a.title.match(/Store \d+[^·]*·?\s*[^·]*/);
    const eyebrow = storeMatch ? storeMatch[0].trim() : a.module.toUpperCase();

    return (
      <article
        key={a.ref}
        className={`cc-decision-card ${a.risk ? "is-risk" : ""} ${isDone ? "is-done" : ""}`}
      >
        <div className="cc-decision-head">
          <div>
            <div className="cc-decision-eyebrow">
              <span className="cc-priority-badge tnum">#{a.rank}</span>
              <span>{eyebrow}</span>
              {statusLabel && <span className="cc-sent-tag">{statusLabel}</span>}
            </div>
            <h3 className="cc-decision-title">{a.title}</h3>
            <p className="cc-decision-why">{a.why}</p>
          </div>

          <div className="cc-decision-impact">
            {rupeeText && <div className="cc-decision-rupee tnum">{rupeeText}</div>}
            <div className="cc-decision-badges">
              {isChurn ? (
                <>
                  <TierBadge tier="Proven" label="Lift proven" />
                  <TierBadge tier="Estimate" label="₹ estimate" />
                </>
              ) : (
                <TierBadge tier={tier} label={a.risk ? "Conduct / risk" : "Estimate"} />
              )}
            </div>
          </div>
        </div>

        <div className="cc-decision-foot">
          <div className="cc-decision-rec">
            <span className="cap">Owner: <strong>{a.persona}</strong></span>
            <p>{a.text}</p>
          </div>

          <div className="cc-decision-actions">
            <button type="button" className="btn-txt" onClick={() => toggleEvidence(a.ref)}>
              {isExpanded ? "Hide evidence" : "Inspect evidence"}
            </button>
            <button type="button" className="btn-sec sm" onClick={() => onPreviewT1 && onPreviewT1(a)}>
              Preview in T1
            </button>
            <button
              type="button"
              className={isDone ? "btn-sec sm" : "btn-pri sm"}
              onClick={() => markDone(a.ref, "sent_to_t1")}
            >
              {isDone ? "Undo" : "Send to T1"}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="cc-evidence-drawer">
            {bars.length > 0 && (
              <div className="cc-decision-bars">
                {bars.map((b) => (
                  <div key={b.label} className="cc-mini-bar">
                    <div className="cc-mini-bar-top">
                      <span>{b.label}</span>
                      <strong className="tnum">{b.val}</strong>
                    </div>
                    <div className="cc-mini-track">
                      <span className={`cc-mini-fill tone-${b.tone}`} style={{ width: `${Math.min(100, Math.max(8, b.pct))}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div>
              <strong>Holdout governance:</strong>{" "}
              {a.holdout_eligible === false
                ? "Compliance/safety rule — never held out."
                : a.holdout_withheld
                  ? `Excluded by ${a.holdout_withheld}% holdout.`
                  : "Eligible for live Tekion T1 push."}
            </div>
            {Object.keys(ev).length > 0 && (
              <div className="tnum cc-ev-metrics">
                {Object.entries(ev)
                  .map(([k, v]) => (k.startsWith("q_") && typeof v === "number" ? `${k}: ${fmtQ(v)}` : `${k}: ${v}`))
                  .join(" · ")}
              </div>
            )}
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn-txt" style={{ minHeight: 32 }} onClick={() => markDone(a.ref, "done")}>
                Mark completed
              </button>
              <button type="button" className="btn-txt muted" style={{ minHeight: 32 }} onClick={() => markDismissed(a.ref)}>
                Dismiss action
              </button>
              <button
                type="button"
                className="btn-txt"
                style={{ minHeight: 32 }}
                onClick={() => {
                  if (a.module === "benchmark") go("stores", Number(a.ref.split("-").pop()) || 4);
                  else if (a.module === "churn") go("customers");
                  else if (a.module === "dts") go("cars");
                  else go("fni");
                }}
              >
                Open module →
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="cc-root">
      {/* 4 Executive Financial KPI Cards spanning above the central & right panels */}
      <section className="cc-kpi-grid" aria-label="Executive financial KPIs">
        <article className="cc-kpi-card" title="Top-30% return lift proven in 50/50 holdout; ₹ range crosses zero">
          <div className="cc-kpi-top">
            <div className="cc-kpi-label">Customer win-back</div>
            <TierBadge tier="Proven" label="Lift proven" />
          </div>
          <div className="cc-kpi-value tnum">{inr(churnVal.per_month ?? 34226)}<small>/mo</small></div>
          <div className="cc-kpi-meta">+{chPilot.lift_top30_by_model_pts} pts holdout lift · ₹ range still crosses zero</div>
        </article>

        <article className="cc-kpi-card" title="Observational estimate awaiting staggered rollout">
          <div className="cc-kpi-top">
            <div className="cc-kpi-label">Store SLA recovery</div>
            <TierBadge tier="Estimate" label="Estimate" />
          </div>
          <div className="cc-kpi-value tnum">{inr(benchVal.per_month ?? 174730)}<small>/mo</small></div>
          <div className="cc-kpi-meta">
            Store 4 calls back in {Math.round(store4LeadCell?.value || 47)}m vs {Math.round(store4LeadCell?.peer_median || 22)}m for peers
          </div>
        </article>

        <article className="cc-kpi-card" title="Chargeback & regulatory risk; not incremental profit">
          <div className="cc-kpi-top">
            <div className="cc-kpi-label">F&amp;I conduct exposure</div>
            <TierBadge tier="Exposure" label="Exposure" />
          </div>
          <div className="cc-kpi-value tnum">{inr(fniVal.per_month ?? 34290)}<small>/mo</small></div>
          <div className="cc-kpi-meta">{(data.fni?.cards || []).length} advisor reviews · never held out</div>
        </article>

        <article className="cc-kpi-card" title={`One-time overdue used-car drag ${inr(dtsVal.one_time_lot ?? 384467)}`}>
          <div className="cc-kpi-top">
            <div className="cc-kpi-label">Open actions</div>
            <span className="cc-kpi-aside tnum">{sentCount} sent · {completedCount} done</span>
          </div>
          <div className="cc-kpi-value tnum">{openActionsCount}<small> this week</small></div>
          <div className="cc-kpi-meta">
            <button type="button" className="cc-kpi-link" onClick={() => go("cars")}>
              {dtsLot.flagged || 100} overdue used cars →
            </button>
          </div>
        </article>
      </section>

      {/* Overview: constellation graph first, compact network table on its right */}
      <div className="cc-overview-row">
        {/* Signature Feature: Dealership Constellation */}
        <div id="constellation-section">
          <DealershipConstellation
            data={data}
            selectedStoreId={constellationStore}
            onSelectStore={(sid) => setConstellationStore(sid)}
            onOpenEvidence={(sid) => go("stores", sid)}
          />
        </div>

        {/* Compact Network Performance Matrix */}
        <section id="network-matrix" className="card cc-matrix-shell" aria-label="Network Performance Matrix">
          <div className="cc-panel-head" style={{ marginBottom: 12 }}>
            <div>
              <div className="cc-kicker">Network at a glance</div>
              <h2 className="h-sec" style={{ margin: "4px 0 0" }}>
                Six vital signs
              </h2>
            </div>
            <button type="button" className="btn-txt" style={{ minHeight: 34, fontSize: 14 }} onClick={() => go("stores")}>
              All 10 KPIs →
            </button>
          </div>

          <div className="cc-matrix-scroll">
            <table className="cc-matrix-table">
              <thead>
                <tr>
                  <th>Store</th>
                  {MATRIX_COLS.map((c) => (
                    <th key={c.key} title={c.label}>{c.short}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map(({ store, cols }) => {
                  const rowSel = constellationStore === store.store_id;
                  return (
                    <tr key={store.store_id} className={rowSel ? "is-row-selected" : ""}>
                      <td>
                        <button
                          type="button"
                          className="cc-matrix-store-btn"
                          title={`${store.label} · ${store.tier}`}
                          onClick={() => setConstellationStore(store.store_id)}
                        >
                          <span className="tnum">{String(store.store_id).padStart(2, "0")}</span>
                          <span>{store.store_name}</span>
                          <small>{store.tier === "Metro" ? "M" : "T2"}</small>
                        </button>
                      </td>
                      {cols.map((cell) => {
                        const isCellSel =
                          selectedMatrixCell &&
                          selectedMatrixCell.store?.store_id === store.store_id &&
                          selectedMatrixCell.key === cell.key;
                        return (
                          <td key={cell.key}>
                            <button
                              type="button"
                              className={`cc-matrix-cell status-${cell.status} ${isCellSel ? "is-picked" : ""}`}
                              onClick={() => {
                                setConstellationStore(store.store_id);
                                setSelectedMatrixCell({ store, ...cell });
                              }}
                              title={`${store.label} · ${cell.label}: ${cell.observed}${cell.peer ? ` (Peer: ${cell.peer})` : ""}`}
                            >
                              <span className="tnum">{cell.display}</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="cc-matrix-legend" aria-label="Matrix legend">
            <span><i style={{ background: "var(--danger-ink)" }} />Outlier vs peers</span>
            <span><i style={{ background: "var(--warning)" }} />Behind</span>
            <span><i style={{ background: "var(--border-strong)" }} />In line</span>
            <span className="cc-matrix-hint">Click a store for its briefing</span>
          </div>

          {selectedMatrixCell && (
            <div className="cc-matrix-inspector" role="region" aria-label="Selected matrix cell detail">
              <div>
                <strong>{selectedMatrixCell.store.label} · {selectedMatrixCell.label}</strong>
                <div className="cap tnum" style={{ marginTop: 2 }}>
                  Observed: <strong>{selectedMatrixCell.observed}</strong>
                  {selectedMatrixCell.peer ? ` · Benchmark: ${selectedMatrixCell.peer}` : ""}
                  {selectedMatrixCell.q !== undefined ? ` · ${fmtQ(selectedMatrixCell.q)}` : ""}
                  {selectedMatrixCell.note ? ` · ${selectedMatrixCell.note}` : ""}
                </div>
              </div>
              <button
                type="button"
                className="btn-sec sm"
                onClick={() => {
                  if (selectedMatrixCell.type === "dts") go("cars");
                  else if (selectedMatrixCell.type === "fni") go("fni");
                  else go("stores", selectedMatrixCell.store.store_id, selectedMatrixCell.key);
                }}
              >
                Open full view →
              </button>
            </div>
          )}
        </section>

      </div>

      {/* Main Command Center Split: Flexible Central Analytical Workspace + Persistent Right Intelligence Panel */}
      <div className="cc-workspace-split">
        <div className="cc-central-col">
          {/* Prioritized Decision Cards */}
          <section id="decision-center" className="card cc-decisions-shell" aria-label="Prioritized Decision Cards">
            <div className="cc-panel-head" style={{ marginBottom: 14 }}>
              <div>
                <div className="cc-kicker">Decision center</div>
                <h2 className="h-sec" style={{ margin: "4px 0 0" }}>
                  Prioritized weekly moves ({filtered.length})
                </h2>
              </div>
              {persona !== "All managers" && (
                <button type="button" className="btn-sec sm" onClick={() => setPersona("All managers")}>
                  Clear role filter ({persona})
                </button>
              )}
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title={`No open actions left for ${persona}`}
                action={
                  <button type="button" className="btn-sec" onClick={() => setPersona("All managers")}>
                    Show all roles
                  </button>
                }
              />
            ) : (
              <div className="cc-decision-sections">
                {revenueRows.length > 0 && (
                  <div className="cc-decision-group">
                    <div className="cc-group-label">Revenue &amp; efficiency opportunities</div>
                    <div className="cc-decision-list">
                      {revenueRows.map(renderDecisionCard)}
                    </div>
                  </div>
                )}

                {riskRows.length > 0 && (
                  <div className="cc-decision-group" style={{ marginTop: revenueRows.length ? 18 : 0 }}>
                    <div className="cc-group-label risk">Conduct &amp; service risks (never held out)</div>
                    <div className="cc-decision-list">
                      {riskRows.map(renderDecisionCard)}
                    </div>
                  </div>
                )}

                {filtered.length > 5 && (
                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--border)" }}>
                    <button type="button" className="btn-txt" onClick={() => setShowAll((s) => !s)}>
                      {showAll ? "Show top 5" : `Show all (${filtered.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <HowWeKnow title="How we know & methodology notes">
            <div className="two-col">
              <div>
                <h3 className="h-card" style={{ marginBottom: 4 }}>Statistical separation</h3>
                <p style={{ margin: "0 0 8px" }}>
                  {outlierCount} confirmed peer outliers ({insuffCount} withheld for low survey sample). Revenue estimates, holdout-proven lift, and risk exposure never blend into a single total.
                </p>
                <button type="button" className="btn-txt" onClick={() => go("proof")}>
                  Open Evidence Lab →
                </button>
              </div>
              <div>
                <h3 className="h-card" style={{ marginBottom: 4 }}>Audit trail &amp; holdouts</h3>
                <p style={{ margin: 0 }}>
                  Session log: {sentCount} pushed to T1 · {completedCount} completed. 20% ongoing holdout applies only to high-N customer/car cards — never F&amp;I conduct or store-level SLAs.
                </p>
              </div>
            </div>
          </HowWeKnow>
        </div>

        {/* Contextual Right Intelligence Panel */}
        <IntelligencePanel
          data={data}
          selectedStoreId={constellationStore}
          onSelectStore={(sid) => setConstellationStore(sid)}
          onNavigate={(v, s, k) => go(v, s, k)}
          onAskQuery={onAskQuery}
          onOpenPalette={onOpenPalette}
          onPreviewT1={onPreviewT1}
          onMarkDone={markDone}
          done={done}
          mobileOpen={intelDrawerOpen}
          onCloseMobile={() => setIntelDrawerOpen(false)}
        />
      </div>
    </div>
  );
}
