import React, { useEffect, useMemo, useState } from "react";
import { ActionCard, DetailPanel, EmptyState, HowWeKnow, PageHeader, TierBadge } from "../components/index.js";
import { Dumbbell, LineChart } from "../charts.jsx";
import { fmtKpi, fmtQ } from "../util.js";

const CORE_KPIS = [
  { key: "lead_response_min", label: "Lead response" },
  { key: "close_rate", label: "Close rate" },
  { key: "service_csi", label: "Service CSI" },
  { key: "promise_miss_rate", label: "Late service" },
  { key: "fni_attach", label: "F&I attach" },
];

const ALL_KPIS = [
  { key: "lead_response_min", label: "Lead response" },
  { key: "unlogged_response_pct", label: "Unlogged" },
  { key: "appointment_rate", label: "Appt rate" },
  { key: "show_rate", label: "Show rate" },
  { key: "close_rate", label: "Close rate" },
  { key: "sales_csi", label: "Sales CSI" },
  { key: "service_csi", label: "Service CSI" },
  { key: "promise_miss_rate", label: "Late service" },
  { key: "fni_attach", label: "F&I attach" },
  { key: "front_gross_per_unit", label: "Front gross" },
];

function cellState(c, view) {
  if (view === "peer" && c.status === "insufficient_data") {
    return { key: "insuff", cls: "state-insuff", label: "Insufficient data" };
  }
  const flag = view === "peer" ? c.flag_peer : c.flag_flat;
  if (flag) {
    return { key: "outlier", cls: "state-outlier", label: "Outlier" };
  }
  const sev = view === "peer" ? c.severity_peer : c.severity_flat * 1.6;
  if (sev >= 1.2) {
    return { key: "behind", cls: "state-behind", label: "Behind" };
  }
  return { key: "inline", cls: "state-inline", label: "In line" };
}

function formatCellValue(kpi, value) {
  if (kpi.unit === "₹") return `₹${Math.round(value / 1000)}k`;
  return fmtKpi(kpi, value);
}

export default function Stores({ data, done, markDone, focusStore, setFocusStore, focusKpi, setFocusKpi }) {
  const b = data.benchmark;
  const mt = b.multiple_testing || {};

  // Pick top peer outlier cleanly as default (Store 4 · lead_response_min)
  const topOutlier = useMemo(() => {
    const flagged = (b.cells || []).filter((c) => c.flag_peer);
    if (!flagged.length) return { store: 4, kpi: "lead_response_min" };
    const top = [...flagged].sort((a, z) => (a.q_peer ?? 1) - (z.q_peer ?? 1))[0];
    return { store: top.store_id, kpi: top.kpi };
  }, [b.cells]);

  const [view, setView] = useState("peer");
  const [showAllKpis, setShowAllKpis] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tip, setTip] = useState(null);
  const [pick, setPick] = useState({
    store: focusStore || topOutlier.store,
    kpi: focusKpi || topOutlier.kpi,
  });

  useEffect(() => {
    if (focusStore || focusKpi) {
      setPick({
        store: focusStore || topOutlier.store,
        kpi: focusKpi || topOutlier.kpi,
      });
      setPanelOpen(true);
    }
  }, [focusStore, focusKpi, topOutlier]);

  const kpiMap = useMemo(() => {
    const m = {};
    (b.kpis || []).forEach((k) => { m[k.key] = k; });
    return m;
  }, [b.kpis]);

  const cellMap = useMemo(() => {
    const m = {};
    (b.cells || []).forEach((c) => { m[`${c.store_id}|${c.kpi}`] = c; });
    return m;
  }, [b.cells]);

  const cols = showAllKpis ? ALL_KPIS : CORE_KPIS;
  const metroStores = data.stores.filter((s) => s.tier === "Metro");
  const tier23Stores = data.stores.filter((s) => s.tier !== "Metro");

  const store = data.stores.find((s) => s.store_id === pick.store) || data.stores[0];
  const kpi = kpiMap[pick.kpi] || b.kpis[0];
  const kpiLabel = (ALL_KPIS.find((x) => x.key === pick.kpi) || {}).label || kpi.label;
  const c = cellMap[`${pick.store}|${pick.kpi}`] || b.cells[0];
  const st = cellState(c, view);

  // Match root cause for this store & KPI (close_rate shares lead_response_min action on Store 4)
  const storeRootCauses = b.root_causes.filter((r) => r.store_id === pick.store);
  const matchedRootCause =
    storeRootCauses.find((r) => r.kpi === pick.kpi) ||
    (pick.kpi === "close_rate" ? storeRootCauses.find((r) => r.kpi === "lead_response_min") : null) ||
    null;

  const fallbackOutlierCard =
    !matchedRootCause && st.key === "outlier"
      ? {
          id: `bench-${pick.store}-${pick.kpi}`,
          title: `${store.label} · ${kpiLabel}`,
          reasons: [
            `${kpiLabel} sits at ${fmtKpi(kpi, c.value)} vs ${fmtKpi(kpi, c.peer_median)} for peers.`,
            `Confirmed under FDR (${fmtQ(c.q_peer)}) across ${c.persistence_months}/3 recent months.`,
            "Review workflow bottlenecks and unlogged steps with the store team.",
          ],
          what_if: `Closing half the peer gap brings ${kpiLabel.toLowerCase()} back toward ${fmtKpi(kpi, c.peer_median)}.`,
          rupees: 0,
          proof_tier: "Estimate",
          owner: pick.kpi === "promise_miss_rate" || pick.kpi === "service_csi" ? "Service manager" : "Sales manager",
          action: `Review ${kpiLabel.toLowerCase()} exceptions at ${store.label} this week.`,
          evidence: { z_peer: c.z_peer, q_peer: c.q_peer, persistence_months: c.persistence_months },
        }
      : null;

  const detailActionCard = matchedRootCause || fallbackOutlierCard;
  const driverTreeStore = storeRootCauses.find((r) => Array.isArray(r.driver_tree) && r.driver_tree.length > 0);

  const selectCell = (sid, kpiKey) => {
    setPick({ store: sid, kpi: kpiKey });
    if (setFocusStore) setFocusStore(sid);
    if (setFocusKpi) setFocusKpi(kpiKey);
    setPanelOpen(true);
  };

  // 12-month trend moved strictly into collapsed HowWeKnow
  const trend = useMemo(() => {
    const months = [...new Set(b.close_rate_trend.map((r) => r.month))];
    const tier = store.tier;
    const ids = data.stores.filter((s) => s.tier === tier).map((s) => s.store_id);
    const idx = (m) => months.indexOf(m);
    const series = ids
      .filter((id) => id !== pick.store)
      .map((id) => ({
        name: `Store ${id}`,
        color: "#E7E1D6",
        width: 1.5,
        dim: true,
        points: b.close_rate_trend.filter((r) => r.store_id === id).map((r) => ({ x: idx(r.month), y: r.value })),
      }));
    const med = months.map((m, i) => {
      const vals = b.close_rate_trend
        .filter((r) => r.month === m && ids.includes(r.store_id) && r.store_id !== pick.store)
        .map((r) => r.value)
        .sort((a, z) => a - z);
      return { x: i, y: vals[Math.floor(vals.length / 2)] };
    });
    series.push({ name: `${tier} peer median`, color: "#B08455", width: 3, points: med, label: "Peer median" });
    series.push({
      name: `Store ${pick.store}`,
      color: "#1F3A5F",
      width: 3.5,
      label: `Store ${pick.store}`,
      points: b.close_rate_trend.filter((r) => r.store_id === pick.store).map((r) => ({ x: idx(r.month), y: r.value })),
    });
    return { months, series };
  }, [b, pick.store, store.tier, data.stores]);

  const pageTitle =
    view === "peer"
      ? `${mt.peer_flagged_cells || 0} real outliers across ${data.stores.length} stores`
      : `${mt.flat_flagged_cells || 0} flat flags against group average`;

  const renderGroupRows = (groupLabel, list) => (
    <>
      <tr className="hm-tier-label">
        <td colSpan={cols.length + 1}>{groupLabel}</td>
      </tr>
      {list.map((s) => (
        <tr key={s.store_id}>
          <th className="hm-sticky-store" scope="row">
            <button
              type="button"
              className={`hm-store-name ${pick.store === s.store_id ? "on" : ""}`}
              onClick={() => selectCell(s.store_id, pick.kpi)}
            >
              {s.label}
            </button>
          </th>

          {cols.map((col) => {
            const kMeta = kpiMap[col.key];
            const cell = cellMap[`${s.store_id}|${col.key}`];
            if (!kMeta || !cell) return <td key={col.key} />;
            const state = cellState(cell, view);
            const isPicked = pick.store === s.store_id && pick.kpi === col.key;
            const printVal = state.key === "insuff" ? "Low n" : formatCellValue(kMeta, cell.value);

            const openTip = (e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setTip({
                x: Math.min(window.innerWidth - 290, Math.max(12, r.left)),
                y: Math.min(window.innerHeight - 90, r.bottom + 8),
                title: `${s.label} · ${col.label}`,
                line:
                  state.key === "insuff"
                    ? cell.insufficient_note
                    : `${fmtKpi(kMeta, cell.value)} vs ${fmtKpi(kMeta, view === "peer" ? cell.peer_median : cell.group_mean)} · ${fmtQ(cell.q_peer)} · ${state.label}`,
              });
            };

            return (
              <td key={col.key}>
                <button
                  type="button"
                  className={`hm-box ${state.cls} ${isPicked ? "is-picked" : ""}`}
                  aria-label={`${s.label}, ${col.label}: ${state.key === "insuff" ? "Insufficient data" : fmtKpi(kMeta, cell.value)} (${state.label})`}
                  onClick={() => selectCell(s.store_id, col.key)}
                  onMouseEnter={openTip}
                  onMouseLeave={() => setTip(null)}
                  onFocus={openTip}
                  onBlur={() => setTip(null)}
                >
                  {printVal}
                </button>
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );

  const refMetricLabel = view === "peer" ? "peer median" : "group avg";
  const refMetricValue = view === "peer" ? c.peer_median : c.group_mean;

  return (
    <div>
      <PageHeader
        title={pageTitle}
        subtitle="Which store is truly off compared with stores like it, and why?"
        right={
          <div className="seg" role="tablist" aria-label="Comparison mode">
            <button
              type="button"
              role="tab"
              aria-selected={view === "peer"}
              className={view === "peer" ? "on" : ""}
              onClick={() => setView("peer")}
            >
              Fair view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "flat"}
              className={view === "flat" ? "on" : ""}
              onClick={() => setView("flat")}
            >
              Flat view
            </button>
          </div>
        }
      />

      <div className="stores-layout">
        {/* Left 60%: Simplified Heatmap */}
        <section className="stores-hm-card" aria-label="Store performance matrix">
          <div className="stores-hm-top">
            <span className="cap"><em>Select any cell to read the story below</em></span>
            <button
              type="button"
              className="btn-txt"
              style={{ fontSize: 14 }}
              onClick={() => setShowAllKpis((v) => !v)}
            >
              {showAllKpis ? "Core 5 KPIs" : "Show all KPIs"}
            </button>
          </div>

          <div className="stores-hm-scroll">
            <table className="hm-grid">
              <thead>
                <tr>
                  <th className="hm-sticky-store" scope="col">
                    <span className="cap">Store</span>
                  </th>
                  {cols.map((col) => (
                    <th key={col.key} className="hm-kpi-th" scope="col">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderGroupRows("Metro", metroStores)}
                {renderGroupRows("Tier-2/3", tier23Stores)}
              </tbody>
            </table>
          </div>

          {/* 4-item legend in one line under the grid */}
          <div className="hm-legend-line" aria-label="Heatmap states">
            <span className="hm-legend-item">
              <span className="hm-swatch" style={{ background: "#F2EEE6" }} />
              In line
            </span>
            <span className="hm-legend-item">
              <span className="hm-swatch" style={{ background: "#FBF3E8" }} />
              Behind
            </span>
            <span className="hm-legend-item">
              <span className="hm-swatch" style={{ background: "var(--critical)", borderColor: "var(--critical)" }} />
              Outlier
            </span>
            <span className="hm-legend-item">
              <span className="hm-swatch" style={{ background: "var(--insuff-bg)" }} />
              Insufficient data
            </span>
          </div>
        </section>

        {/* Selected cell detail, stacked below the matrix (bottom sheet on mobile) */}
        <DetailPanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          title={`${store.label} · ${kpiLabel}`}
          subtitle={
            st.key === "insuff"
              ? "Insufficient sample"
              : `${fmtKpi(kpi, c.value)} vs ${fmtKpi(kpi, refMetricValue)} ${refMetricLabel}`
          }
        >
          <div className={`stores-detail-grid ${driverTreeStore ? "has-why" : ""}`}>
          <div className="stores-detail-main">
          {st.key === "insuff" ? (
            <EmptyState
              title="Sample too small to judge"
              description={`${c.insufficient_note} Action: Raise survey response to 30% with automated SMS prompts after service closeout.`}
            />
          ) : detailActionCard ? (
            <ActionCard
              card={detailActionCard}
              embedded={true}
              done={!!done[detailActionCard.id]}
              onDone={(id) => markDone(id)}
              primaryLabel={done[detailActionCard.id] ? "Sent · Undo" : "Send to owner"}
            />
          ) : (
            <div style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                <strong style={{ fontSize: 15 }}>{st.label}</strong>
                <TierBadge tier={st.key === "behind" ? "Estimate" : "Proven"} label={st.label} />
              </div>
              <p className="muted" style={{ fontSize: 15, margin: 0 }}>
                Within {store.tier} peer spread ({fmtQ(c.q_peer)}). No intervention flagged.
              </p>
            </div>
          )}

          </div>

          {driverTreeStore && (
            <div className="stores-detail-why">
              <h3 className="h-card">Where the gap comes from</h3>
              <p className="cap" style={{ margin: "0 0 14px" }}>Store {driverTreeStore.store_id} funnel vs peers</p>
              <div>
                {driverTreeStore.driver_tree.map((t) => (
                  <Dumbbell
                    key={t.step}
                    label={t.step}
                    note={`${t.share_of_gap}% of gap`}
                    a={t.store}
                    b={t.peer}
                    aLabel={`Store ${driverTreeStore.store_id}`}
                    bLabel="Peers"
                    max={100}
                    fmt={(v) => `${v.toFixed(0)}%`}
                  />
                ))}
              </div>
            </div>
          )}
          </div>
        </DetailPanel>
      </div>

      {/* Collapsed HowWeKnow: 12-month trend, KPI definitions, FDR method, flat-view explanation */}
      <HowWeKnow title="How we know">
        <div className="two-col">
          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>12-month close rate trend ({store.label})</h3>
            <LineChart
              series={trend.series}
              height={220}
              xFmt={(i) => {
                const m = trend.months[i];
                return m ? new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" }) : "";
              }}
              yFmt={(v) => `${v.toFixed(0)}%`}
              note="Mature 30-day close rate trend"
            />
          </div>

          <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
            <div>
              <h3 className="h-card">Peer spread &amp; FDR method</h3>
              <p style={{ margin: 0 }}>
                Each store is benchmarked only against same-tier peers across trailing store-months shrunk with empirical Bayes and native KPI floors. Benjamini–Hochberg false-discovery control (q &lt; 0.05 across {mt.tested_cells || 119} tested cells) separates real outliers from ~{mt.expected_chance_flags_unadjusted} chance flags.
              </p>
            </div>
            <div>
              <h3 className="h-card">Why flat view produces false flags</h3>
              <p style={{ margin: 0 }}>
                Flat view compares Tier-2/3 stores directly against Metro volumes without tier peers or multiple-testing control, triggering {mt.flat_flagged_cells} flags instead of true peer outliers.
              </p>
            </div>
          </div>
        </div>

        <div className="tbl-wrap" style={{ marginTop: 12 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>KPI</th>
                <th>Unit</th>
                <th>Definition</th>
              </tr>
            </thead>
            <tbody>
              {(b.kpis || []).map((k) => (
                <tr key={k.key}>
                  <td><strong>{k.label}</strong></td>
                  <td>{k.unit}</td>
                  <td>{k.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HowWeKnow>

      {tip && (
        <div className="tip-pop" style={{ left: tip.x, top: tip.y }}>
          <div style={{ fontWeight: 600, marginBottom: 2 }}>{tip.title}</div>
          <div>{tip.line}</div>
        </div>
      )}
    </div>
  );
}
