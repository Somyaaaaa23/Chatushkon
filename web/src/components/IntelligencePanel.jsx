import React, { useState } from "react";
import { fmtMoneyUnit, fmtQ, inr } from "../util.js";
import TierBadge from "./TierBadge.jsx";
import { summarizeStoreHealth } from "./DealershipConstellation.jsx";

export default function IntelligencePanel({
  data,
  selectedStoreId,
  onSelectStore,
  onNavigate,
  onAskQuery,
  onOpenPalette,
  onPreviewT1,
  onMarkDone,
  done,
  mobileOpen,
  onCloseMobile,
}) {
  const [askText, setAskText] = useState("");
  const [askNotice, setAskNotice] = useState(null);

  const selectedStore = (data.stores || []).find((s) => s.store_id === selectedStoreId) || null;
  const summary = selectedStore ? summarizeStoreHealth(selectedStore, data) : null;

  const chPilot = data.churn?.pilot || {};
  const dtsLot = data.dts?.lot_summary || {};
  const fniCards = data.fni?.cards || [];

  const suggestedQuestions = selectedStore
    ? [
        `Why is Store ${selectedStore.store_id} ${summary?.outliers.length ? "flagged" : "performing like this"}?`,
        "Which intervention has the strongest evidence?",
        "Which cars need attention today?",
        "Which advisors need a review?",
      ]
    : [
        "Why is Store 4 below its peers?",
        "Who should we call this week?",
        "Which cars need attention today?",
        "Which advisors need a review?",
      ];

  const handleAskSubmit = (e) => {
    e.preventDefault();
    const q = askText.trim();
    if (!q) {
      onOpenPalette();
      return;
    }
    const ok = onAskQuery(q);
    if (!ok) {
      setAskNotice("Ask one of the 4 verified operational questions below.");
    } else {
      setAskNotice(null);
      setAskText("");
    }
  };

  // Matching action card for selected store if one exists
  const matchingAction = selectedStore
    ? (data.actions || []).find(
        (a) =>
          a.ref.endsWith(`-${selectedStore.store_id}`) ||
          a.title.includes(`Store ${selectedStore.store_id} `) ||
          (summary?.fniCards[0] && a.ref === `fni-${summary.fniCards[0].advisor_id}`)
      )
    : null;

  const primaryRootCause = summary?.rootCauses?.[0] || null;
  const dtsStoreRow = selectedStore
    ? (data.dts?.store_view || []).find((x) => x.store_id === selectedStore.store_id)
    : null;
  const storeOverdueCost = dtsStoreRow?.cost_at_risk || 0;

  const bodyContent = (
    <div className="cc-intel-inner">
      <div className="cc-intel-head">
        <div className="cc-kicker">{selectedStore ? "Store briefing" : "Network briefing"}</div>
        <div style={{ display: "flex", gap: 6 }}>
          {selectedStore && (
            <button type="button" className="btn-sec sm" onClick={() => onSelectStore(null)}>
              Network
            </button>
          )}
          {mobileOpen && (
            <button type="button" className="btn-sec sm" onClick={onCloseMobile}>
              Close
            </button>
          )}
        </div>
      </div>

      {/* Selected Dealership Context OR Group Executive Briefing */}
      {selectedStore && summary ? (
        <div className="cc-intel-section">
          <div className="cc-store-badge-row">
            <h3 className="cc-intel-store-title">
              Store {String(selectedStore.store_id).padStart(2, "0")} — {selectedStore.store_name}
            </h3>
            <span className={`cc-status-pill status-${summary.status}`}>
              {summary.status === "critical"
                ? "Review required"
                : summary.status === "warning"
                  ? "Watch"
                  : summary.status === "neutral"
                    ? "Partial data"
                    : "In line"}
            </span>
          </div>
          <div className="cap" style={{ marginBottom: 12 }}>
            {selectedStore.city} · {selectedStore.tier} cohort · {selectedStore.bays} service bays · {summary.vol.enquiries.toLocaleString("en-IN")} enquiries (3M)
          </div>

          {/* Real KPI Benchmarks for the selected store */}
          <div className="cc-intel-metrics">
            {summary.leadCell && (
              <div className="cc-intel-metric-row">
                <span>Observed response time</span>
                <strong className="tnum">
                  {Math.round(summary.leadCell.value)} min
                  <small> · Peer {Math.round(summary.leadCell.peer_median)}m</small>
                </strong>
              </div>
            )}
            {summary.closeCell && (
              <div className="cc-intel-metric-row">
                <span>Close rate vs peers</span>
                <strong className="tnum">
                  {summary.closeCell.value.toFixed(1)}%
                  <small> · Peer {summary.closeCell.peer_median.toFixed(1)}%</small>
                </strong>
              </div>
            )}
            {summary.promCell && (
              <div className="cc-intel-metric-row">
                <span>Late service deliveries</span>
                <strong className="tnum">
                  {summary.promCell.value.toFixed(0)}%
                  <small> · Peer {summary.promCell.peer_median.toFixed(0)}%</small>
                </strong>
              </div>
            )}
            <div className="cc-intel-metric-row">
              <span>Overdue used cars on lot</span>
              <strong className="tnum">
                {summary.overdueCars.length} cars
                {storeOverdueCost > 0 ? <small> · ~{inr(storeOverdueCost)} drag</small> : null}
              </strong>
            </div>
            {summary.rupeeOpp > 0 && (
              <div className="cc-intel-metric-row highlight">
                <span>{summary.fniCards.length > 0 ? "Conduct risk exposure" : "Estimated monthly recovery"}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <strong className="tnum">{inr(summary.rupeeOpp)}/mo</strong>
                  <TierBadge tier={summary.fniCards.length > 0 ? "Exposure" : "Estimate"} />
                </div>
              </div>
            )}
          </div>

          {/* Why this matters & Supporting Evidence */}
          {primaryRootCause ? (
            <div className="cc-intel-block">
              <div className="cc-intel-label">WHY THIS MATTERS</div>
              <p className="cc-intel-copy">{primaryRootCause.headline}</p>
              <div className="cc-intel-label" style={{ marginTop: 10 }}>SUPPORTING EVIDENCE</div>
              <ul className="cc-intel-bullets">
                {primaryRootCause.reasons.slice(0, 2).map((r) => (
                  <li key={r}>{r}</li>
                ))}
                {summary.outliers[0]?.q_peer !== undefined && (
                  <li className="tnum">BH FDR significance: {fmtQ(summary.outliers[0].q_peer)}</li>
                )}
              </ul>
              <div className="cc-intel-label" style={{ marginTop: 10 }}>RECOMMENDED INTERVENTION</div>
              <p className="cc-intel-copy">{primaryRootCause.action}</p>
              <div className="cc-intel-meta-row">
                <span>Owner: <strong>{primaryRootCause.owner}</strong></span>
                <span>Target SLA: <strong>15 min</strong></span>
              </div>
            </div>
          ) : summary.fniCards.length > 0 ? (
            <div className="cc-intel-block">
              <div className="cc-intel-label">F&amp;I CONDUCT SIGNAL</div>
              <p className="cc-intel-copy">{summary.fniCards[0].headline}</p>
              <p className="cc-intel-copy" style={{ marginTop: 6 }}>{summary.fniCards[0].action}</p>
              <div className="cc-intel-meta-row">
                <span>Owner: <strong>{summary.fniCards[0].owner}</strong></span>
                <TierBadge tier="Exposure" label="Never held out" />
              </div>
            </div>
          ) : summary.insuff.length > 0 ? (
            <div className="cc-intel-block">
              <div className="cc-intel-label">DATA QUALITY GUARD</div>
              <p className="cc-intel-copy">{summary.insuff[0].insufficient_note || "Survey volume too small to grade reliably; protected from false flags."}</p>
            </div>
          ) : (
            <div className="cc-intel-block">
              <div className="cc-intel-label">OPERATIONAL STATUS</div>
              <p className="cc-intel-copy">
                {summary.isTopAgeing
                  ? `Top used-car ageing exposure across the network (${summary.overdueCars.length} overdue listings on lot).`
                  : "All tracked KPIs sit inside peer control bands with zero active F&I conduct flags."}
              </p>
            </div>
          )}

          {/* Review / Deploy Actions */}
          <div className="cc-intel-actions">
            {matchingAction && (
              <>
                <button type="button" className="btn-sec sm" onClick={() => onPreviewT1(matchingAction)}>
                  Preview in T1
                </button>
                <button
                  type="button"
                  className={done[matchingAction.ref] ? "btn-sec sm" : "btn-pri sm"}
                  onClick={() => onMarkDone(matchingAction.ref, "sent_to_t1")}
                >
                  {done[matchingAction.ref] ? "Sent · Undo" : "Send to T1"}
                </button>
              </>
            )}
            <button
              type="button"
              className="btn-txt"
              style={{ minHeight: 34, fontSize: 14 }}
              onClick={() =>
                summary.isTopAgeing
                  ? onNavigate("cars")
                  : summary.fniCards.length > 0
                    ? onNavigate("fni")
                    : onNavigate("stores", selectedStore.store_id, summary.outliers[0]?.kpi || "lead_response_min")
              }
            >
              Inspect full evidence →
            </button>
          </div>
        </div>
      ) : (
        <div className="cc-intel-section">
          <div className="cc-briefing-list">
            <div className="cc-briefing-item">
              <div className="cc-briefing-head">
                <span className="cc-intel-tag risk">Peer Outlier</span>
                <span className="tnum cap">q &lt; 0.001</span>
              </div>
              <strong>Store 04 · Sitapura leads wait 47 min vs 22 min peers</strong>
              <p>Costs ~3.8 cars/mo ({inr(144816)}/mo est.). Click node 04 to inspect driver tree.</p>
            </div>

            <div className="cc-briefing-item">
              <div className="cc-briefing-head">
                <span className="cc-intel-tag proven">Holdout Proven</span>
                <span className="tnum cap">+{chPilot.lift_top30_by_model_pts} pts</span>
              </div>
              <strong>Targeted win-back beats blanket vouchers</strong>
              <p>95% CI +{chPilot.lift_top30_ci_low_pts} to +{chPilot.lift_top30_ci_high_pts} pts; blanket offers lose ₹1.5 L/mo on Sure Things.</p>
            </div>

            <div className="cc-briefing-item">
              <div className="cc-briefing-head">
                <span className="cc-intel-tag risk">Conduct Review</span>
                <span className="tnum cap">{fniCards.length} advisors</span>
              </div>
              <strong>Hidden F&amp;I risk caught at Store 08 (FA-08-2)</strong>
              <p>Cash/used-car mix masks excess attach in raw reports; missing disclosures expose ₹34,290/mo.</p>
            </div>

            <div className="cc-briefing-item">
              <div className="cc-briefing-head">
                <span className="cc-intel-tag warn">Lot Drag</span>
                <span className="tnum cap">{dtsLot.flagged} cars</span>
              </div>
              <strong>{inr(dtsLot.cost_at_risk)} one-time exposure on today&rsquo;s lot</strong>
              <p>Store 10 Alwar leads ageing drag; adding interior shots + pricing alignment cuts days.</p>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Ask Chaturkon */}
      <div className="cc-intel-ask">
        <div className="cc-intel-label">ASK CHATURKON</div>
        <form onSubmit={handleAskSubmit} className="cc-intel-ask-form">
          <input
            type="text"
            value={askText}
            onChange={(e) => {
              setAskText(e.target.value);
              setAskNotice(null);
            }}
            placeholder="Ask a verified network question…"
            aria-label="Ask Chaturkon"
          />
          <button type="submit" className="btn-pri sm">Go</button>
        </form>
        {askNotice && <div className="cc-intel-notice" role="status">{askNotice}</div>}

        <div className="cc-intel-qlist">
          {suggestedQuestions.map((q) => (
            <button
              key={q}
              type="button"
              className="cc-intel-qbtn"
              onClick={() => {
                if (q.startsWith("Why is Store ") && selectedStore) {
                  onNavigate("stores", selectedStore.store_id, summary?.outliers[0]?.kpi || "lead_response_min");
                } else if (q.includes("strongest evidence")) {
                  onNavigate("customers");
                } else {
                  onAskQuery(q);
                }
              }}
            >
              <span>{q}</span>
              <span aria-hidden="true">→</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="cc-right-panel" aria-label="Chaturkon Intelligence Panel">
        {bodyContent}
      </aside>

      {mobileOpen && (
        <div className="cc-drawer-backdrop" onClick={onCloseMobile} role="dialog" aria-modal="true" aria-label="Chaturkon Intelligence">
          <div className="cc-drawer-sheet" onClick={(e) => e.stopPropagation()}>
            {bodyContent}
          </div>
        </div>
      )}
    </>
  );
}
