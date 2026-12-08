import React, { useMemo, useState } from "react";
import { HowWeKnow, PageHeader, TierBadge } from "../components/index.js";
import { inr, proofKindFor } from "../util.js";

const VALIDATION_LABELS = [
  ["store4_response_sla_flagged", "Store 4 response SLA"],
  ["store9_promise_flagged", "Store 9 promise misses"],
  ["store12_csi_insufficient_or_protected", "Store 12 CSI protected"],
  ["fa_08_2_hidden_conduct_flagged", "Hidden F&I (FA-08-2)"],
  ["fa_01_2_not_misbranded_pusher", "Clean high seller safe"],
  ["uplift_top30_beats_blanket", "Targeted > blanket"],
];

function RangeBar({ row, kind }) {
  const val = row.unit_kind === "one_time_lot" ? row.one_time_lot : row.per_month;
  const hasCi = row.ci_low !== null && row.ci_low !== undefined && row.ci_high !== null && row.ci_high !== undefined;

  if (hasCi) {
    const lo = Math.min(row.ci_low, 0, val);
    const hi = Math.max(row.ci_high, val);
    const pad = (hi - lo) * 0.1 || 10000;
    const min = lo - pad;
    const max = hi + pad;
    const pos = (x) => Math.max(2, Math.min(98, ((x - min) / (max - min)) * 100));
    const pLo = pos(row.ci_low);
    const pHi = pos(row.ci_high);
    const pMid = pos(val);
    const pZero = pos(0);
    return (
      <div className="proof-range-wrap" title={`95% CI: ${inr(row.ci_low)} to ${inr(row.ci_high)}`}>
        <div className="proof-range-track">
          <div className="proof-range-zero" style={{ left: `${pZero}%` }} />
          <div className="proof-range-whisker" style={{ left: `${pLo}%`, width: `${Math.max(2, pHi - pLo)}%` }} />
          <div className="proof-range-dot est" style={{ left: `${pMid}%` }} />
        </div>
        <div className="cap tnum">{inr(row.ci_low)} to {inr(row.ci_high)}</div>
      </div>
    );
  }

  const maxRef = 420000;
  const p = Math.max(6, Math.min(94, (Math.abs(val || 0) / maxRef) * 100));
  const dotCls = kind === "risk" ? "exp" : kind === "proven" ? "" : "est";
  return (
    <div className="proof-range-wrap">
      <div className="proof-range-track">
        <div className={`proof-range-dot ${dotCls}`} style={{ left: `${p}%` }} />
      </div>
      <div className="cap">{kind === "risk" ? "Risk exposure (no CI)" : "Point estimate (no CI)"}</div>
    </div>
  );
}

export default function Proof({ data, done = {}, sentMeta = {} }) {
  const valueRows = data.value || [];
  const tr = data.trust || {};
  const m = data.meta || {};
  const a = m.assumptions || {};
  const sv = tr.seed_validation;
  const fbOut = data.churn?.feedback_outcomes || {};
  const [openModule, setOpenModule] = useState(null);

  const surveyValues = useMemo(
    () => Object.entries(tr.survey_response_by_store || {}).map(([sid, v]) => ({ sid: Number(sid), v: Number(v) })),
    [tr.survey_response_by_store]
  );
  const regularSurveys = surveyValues.filter((x) => x.v >= 25);
  const minReg = regularSurveys.length ? Math.min(...regularSurveys.map((x) => x.v)) : 0;
  const maxReg = regularSurveys.length ? Math.max(...regularSurveys.map((x) => x.v)) : 0;
  const lowSurvey = surveyValues.find((x) => x.v < 25);

  const lifecycle = useMemo(() => {
    const actions = data.actions || [];
    const sent = Object.entries(done).filter(([id, v]) => v && sentMeta[id]?.outcome !== "done").length;
    const completed = Object.entries(done).filter(([id, v]) => v && sentMeta[id]?.outcome === "done").length;
    const open = Math.max(0, actions.length - sent - completed);
    let localFeedbackCount = 0;
    try {
      localFeedbackCount = JSON.parse(localStorage.getItem("pulse-feedback") || "[]").length;
    } catch (e) { /* ignore */ }
    return { total: actions.length, open, sent, completed, localFeedbackCount };
  }, [data.actions, done, sentMeta]);

  const modelCompact = [
    { name: "2.1 Churn & win-back", summary: `AUC ${data.churn?.model?.auc?.toFixed(2)} vs 0.50 random` },
    { name: "2.2 Benchmarking", summary: `${data.benchmark?.multiple_testing?.peer_flagged_cells} FDR vs ${data.benchmark?.multiple_testing?.flat_flagged_cells} flat` },
    { name: "2.3 Used cars", summary: `C ${data.dts?.model?.c_index?.toFixed(2)} · MAE ${data.dts?.model?.mae_days} vs ${data.dts?.model?.naive_mae_days}d` },
    { name: "2.4 F&I audit", summary: `${(data.fni?.cards || []).length} GLM vs ${(data.fni?.advisors || []).filter((x) => x.flag_raw).length} raw` },
  ];

  return (
    <div>
      <PageHeader
        title="What's proven, what's estimated, what's at risk"
        subtitle="How much of this is proven, and can we trust it?"
      />

      {/* Value ledger: 4 rows, no grand total */}
      <section className="proof-ledger-card" aria-label="Value ledger by module">
        <div
          className="proof-row proof-ledger-head"
          style={{ cursor: "default", padding: "6px 0", fontSize: 14, fontWeight: 600, color: "var(--ink-2)" }}
        >
          <span>Module</span>
          <span>Value &amp; unit</span>
          <span>Range (central + 95% CI)</span>
          <span>Proof grade</span>
        </div>

        {valueRows.map((row) => {
          const isOpen = openModule === row.module;
          const isOneTime = row.unit_kind === "one_time_lot";
          const displayAmt = isOneTime ? row.one_time_lot : row.per_month;
          const unitTxt = isOneTime ? "one-time on today's lot" : row.unit_kind === "per_month_exposure" ? "/ mo exposure" : "/ mo";
          const kind = proofKindFor(row.proof_tier, row.proof_tier === "Exposure");
          const isChurn = row.module.includes("Churn");

          return (
            <React.Fragment key={row.module}>
              <div
                className="proof-row"
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={() => setOpenModule(isOpen ? null : row.module)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenModule(isOpen ? null : row.module);
                  }
                }}
              >
                <div>
                  <strong style={{ fontSize: 15 }}>{row.module}</strong>
                  <div className="cap">{row.line}</div>
                </div>

                <div className="tnum">
                  <strong style={{ fontSize: 16 }}>{inr(displayAmt)}</strong>{" "}
                  <span className="cap">{unitTxt}</span>
                </div>

                <RangeBar row={row} kind={kind} />

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {isChurn ? (
                    <>
                      <TierBadge tier="Proven" label="Lift proven" />
                      <TierBadge tier="Estimate" />
                    </>
                  ) : (
                    <TierBadge tier={kind === "risk" ? "Exposure" : "Estimate"} />
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="proof-expand">
                  <p style={{ margin: "0 0 6px" }}>{row.how}</p>
                  {row.footnote && <p style={{ margin: "0 0 6px" }}>{row.footnote}</p>}
                  <div className="cap tnum">
                    Assumptions: {Math.round((a.service_gross_margin || 0.45) * 100)}% service margin · {inr(data.churn?.value?.voucher_cost_per_redemption || 604)} voucher · {((a.holding_cost_pct_per_day || 0.0008) * 100).toFixed(2)}%/day holding cost.
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </section>

      {/* "Can we trust it?" — 3 compact cards in one row */}
      <section aria-label="Can we trust it">
        <h2 className="h-sec" style={{ marginBottom: 12 }}>Can we trust it?</h2>
        <div className="proof-trust-grid">
          {/* Card 1: Models */}
          <div className="proof-trust-card">
            <h3 className="h-card" style={{ margin: 0 }}>Models</h3>
            <div>
              {modelCompact.map((mc) => (
                <div key={mc.name} className="proof-mini-row">
                  <span className="cap">{mc.name}</span>
                  <strong className="tnum">{mc.summary}</strong>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Validation */}
          <div className="proof-trust-card">
            <h3 className="h-card" style={{ margin: 0 }}>Validation (20 seeds + null)</h3>
            {sv ? (
              <div>
                <div className="proof-mini-row">
                  <span className="cap">Null false flags</span>
                  <strong className="tnum" style={{ color: "var(--primary)" }}>
                    {sv.null_dataset?.benchmark_false_flags}/120 bench · {sv.null_dataset?.fni_conduct_false_flags}/28 F&amp;I
                  </strong>
                </div>
                {VALIDATION_LABELS.map(([key, label]) => (
                  <div key={key} className="proof-mini-row">
                    <span className="cap">{label}</span>
                    <strong className="tnum">{Number(sv.detection_rates_pct?.[key] ?? 0).toFixed(0)}%</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="cap">Run pipeline/validate_seeds.py to generate 20-seed rates.</div>
            )}
          </div>

          {/* Card 3: Data */}
          <div className="proof-trust-card">
            <h3 className="h-card" style={{ margin: 0 }}>Data</h3>
            <div>
              <div className="proof-mini-row">
                <span className="cap">As-of snapshot</span>
                <strong className="tnum">{m.as_of}</strong>
              </div>
              <div className="proof-mini-row">
                <span className="cap">Batch built</span>
                <strong className="tnum">{new Date(m.generated_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</strong>
              </div>
              <div className="proof-mini-row">
                <span className="cap">Unlogged lead replies</span>
                <strong className="tnum">{tr.null_rates?.lead_first_response_missing_pct}%</strong>
              </div>
              <div className="proof-mini-row">
                <span className="cap">Unsold cars censored</span>
                <strong className="tnum">{tr.null_rates?.used_listings_unsold_censored_pct}%</strong>
              </div>
              <div className="proof-mini-row">
                <span className="cap">Survey capture</span>
                <strong className="tnum">
                  {minReg.toFixed(0)}–{maxReg.toFixed(0)}%
                  {lowSurvey ? ` (Store ${lowSurvey.sid}: ${lowSurvey.v}%)` : ""}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsed HowWeKnow: run provenance, 9 SQL anti-leakage checks, card lifecycle, feedback summary */}
      <HowWeKnow id="proof-how-we-know" title="How we know">
        <div className="two-col">
          <div>
            <h3 className="h-card" style={{ marginBottom: 6 }}>Run provenance &amp; dataset scale</h3>
            <div className="tnum" style={{ display: "grid", gap: 4 }}>
              <div>Run ID: {m.run_id} · Git: {m.git_sha}</div>
              <div style={{ wordBreak: "break-all" }}>Dataset SHA-256: {m.dataset_sha256}</div>
              <div>
                Rows: {tr.row_counts?.lead?.toLocaleString("en-IN")} leads · {tr.row_counts?.customer?.toLocaleString("en-IN")} customers · {tr.row_counts?.repair_order?.toLocaleString("en-IN")} ROs · {tr.row_counts?.used_listing?.toLocaleString("en-IN")} used listings
              </div>
            </div>

            <h3 className="h-card" style={{ margin: "14px 0 6px" }}>Card lifecycle &amp; feedback log</h3>
            <div className="tnum" style={{ display: "grid", gap: 4 }}>
              <div>Action cards: {lifecycle.total} total · {lifecycle.open} open · {lifecycle.sent} sent to T1 · {lifecycle.completed} done</div>
              <div>Outreach outcomes: {fbOut.called_total || 0} logged called · {fbOut.returned || 0} returned · {fbOut.no_return || 0} lapsed · {lifecycle.localFeedbackCount} device events</div>
            </div>
          </div>

          <div>
            <h3 className="h-card" style={{ marginBottom: 6 }}>9 SQL anti-leakage checks</h3>
            {(tr.sql_anti_leakage_checks || []).map((c) => (
              <div key={c.name} className="proof-mini-row">
                <span>{c.name} ({c.violations})</span>
                <strong style={{ color: c.ok ? "var(--primary)" : "var(--critical)" }}>
                  {c.ok ? "PASS" : "FAIL"}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </HowWeKnow>
    </div>
  );
}
