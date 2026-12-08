import React, { useMemo, useState } from "react";
import { Dumbbell, SlopeStrip } from "../charts.jsx";
import { ActionCard, DetailPanel, HowWeKnow, PageHeader } from "../components/index.js";

function conductY(a) {
  return 0.6 * Math.max(0, a.z_missing_disc) + 0.4 * Math.max(0, a.z_cancel_30d);
}

function mapY(rawY) {
  return rawY <= 8 ? rawY : 8 + Math.min(4, (rawY - 8) * 0.28);
}

function dotColor(a, view) {
  const x = view === "fair" ? a.z_controlled : a.z_raw;
  const y = conductY(a);
  if (x >= 3 && y >= 2.5) return "#A3434F";
  if (x >= 3) return "#3E6A54";
  if (y >= 2.5) return "#AF7A30";
  return "#B4AEA3";
}

export default function Fni({ data, done, markDone }) {
  const f = data.fni;
  const advisors = f.advisors || [];
  const conductAdvisors = advisors.filter((a) => a.verdict === "conduct_review");
  const hiddenCount = (f.cards || []).filter((c) => c.hidden_in_raw_view).length;
  const highlight = useMemo(
    () => [
      ...new Set([
        ...conductAdvisors.map((a) => a.advisor_id),
        ...advisors.filter((a) => a.verdict === "high_performer").map((a) => a.advisor_id),
        ...(f.raw_false_flags || []).map((a) => a.advisor_id),
      ]),
    ],
    [advisors, conductAdvisors, f.raw_false_flags]
  );

  const defaultId =
    (f.cards || []).find((c) => c.hidden_in_raw_view)?.advisor_id ||
    conductAdvisors[0]?.advisor_id ||
    advisors[0]?.advisor_id;

  const [view, setView] = useState("fair");
  const [pick, setPick] = useState(defaultId);
  const [mobileOpen, setMobileOpen] = useState(false);

  const a = advisors.find((x) => x.advisor_id === pick) || advisors[0];
  const card = (f.cards || []).find((c) => c.advisor_id === a.advisor_id);
  const det = (f.time_to_detect || {})[a.advisor_id];

  const mon = (m) =>
    m ? new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "Never";

  // SVG 2x2 Matrix Geometry (compact & square-friendly)
  const W = 520;
  const H = 440;
  const m = { l: 48, r: 18, t: 18, b: 40 };
  const xMin = -8;
  const xMax = 12;
  const yMin = -0.8;
  const yMax = 12;
  const X = (xv) => m.l + ((Math.min(xMax, Math.max(xMin, xv)) - xMin) / (xMax - xMin)) * (W - m.l - m.r);
  const Y = (yv) => m.t + (1 - (Math.min(yMax, Math.max(yMin, yv)) - yMin) / (yMax - yMin)) * (H - m.t - m.b);
  const xSplit = X(3.0);
  const ySplit = Y(2.5);

  const actionCardData = card || {
    id: `fni-${a.advisor_id}`,
    title: `${a.verdict_label}: ${a.name} (${a.advisor_id})`,
    reasons: [
      `Attach rate sits at ${a.attach_pct}% vs ${a.expected_pct}% expected for customer and deal mix.`,
      `Missing disclosures at ${a.missing_disclosure_pct}% (group baseline ${f.group_missing_disclosure_pct}%).`,
      `30-day cancellations at ${a.cancel_rate_pct}% (group baseline ${f.group_cancel_pct}%).`,
    ],
    owner: "F&I compliance lead",
    action:
      a.verdict === "high_performer"
        ? "Clean conduct signals — light check only; retain as peer benchmark."
        : "Mix-explained attach rate — no compliance action required.",
    proof_tier: a.verdict === "conduct_review" ? "Exposure" : "Proven",
    evidence: {
      z_controlled: a.z_controlled,
      z_missing_disc: a.z_missing_disc,
      z_cancel_30d: a.z_cancel_30d,
    },
  };

  const reviewId = card?.id || `fni-${a.advisor_id}`;
  const isDone = !!done[reviewId];

  // Clean label offsets so dots outside "No action" never collide with quadrant headers or neighbors
  const labelOffset = (adv) => {
    if (adv.advisor_id === "FA-03-1") return { dx: -10, dy: 14, anchor: "end" };
    if (adv.advisor_id === "FA-01-2") return { dx: -8, dy: -12, anchor: "end" };
    if (adv.advisor_id === "FA-08-2") return { dx: 10, dy: -8, anchor: "start" };
    if (adv.advisor_id === "FA-01-3") return { dx: 0, dy: -12, anchor: "middle" };
    if (adv.advisor_id === "FA-03-2") return { dx: 0, dy: 18, anchor: "middle" };
    return { dx: 9, dy: 4, anchor: "start" };
  };

  return (
    <div>
      <PageHeader
        title={`${conductAdvisors.length} advisors need a conduct review`}
        subtitle={`${hiddenCount} of them is invisible in a raw attach-rate report.`}
        right={
          <div className="seg" role="tablist" aria-label="Evaluation view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "fair"}
              className={view === "fair" ? "on" : ""}
              onClick={() => setView("fair")}
            >
              Fair view (mix-controlled)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "raw"}
              className={view === "raw" ? "on" : ""}
              onClick={() => setView("raw")}
            >
              Raw view
            </button>
          </div>
        }
      />

      <div className="fni-layout">
        {/* Left: 2x2 Verdict Matrix */}
        <section className="fni-matrix-card" aria-label="2 by 2 advisor verdict matrix">
          <svg
            className="fni-svg"
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`F&I verdict matrix in ${view} mode`}
          >
            {/* 4 quadrant backgrounds */}
            <rect x={m.l} y={m.t} width={xSplit - m.l} height={ySplit - m.t} fill="#FBF3E8" />
            <rect x={xSplit} y={m.t} width={W - m.r - xSplit} height={ySplit - m.t} fill="#F7E9E9" />
            <rect x={m.l} y={ySplit} width={xSplit - m.l} height={H - m.b - ySplit} fill="#FFFEFB" />
            <rect x={xSplit} y={ySplit} width={W - m.r - xSplit} height={H - m.b - ySplit} fill="#EAF1EC" />

            {/* Threshold dividers */}
            <line x1={xSplit} x2={xSplit} y1={m.t} y2={H - m.b} stroke="#D7CFC2" strokeWidth="1.5" strokeDasharray="5 4" />
            <line x1={m.l} x2={W - m.r} y1={ySplit} y2={ySplit} stroke="#D7CFC2" strokeWidth="1.5" strokeDasharray="5 4" />
            <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="none" stroke="#E7E1D6" strokeWidth="1" />

            {/* Quadrant labels */}
            <text x={m.l + 10} y={m.t + 18} fontSize="13" fontWeight="600" fill="#8E5F24">Process issue</text>
            <text x={W - m.r - 10} y={m.t + 18} textAnchor="end" fontSize="13" fontWeight="600" fill="#8A2D39">Conduct review</text>
            <text x={m.l + 10} y={ySplit + 18} fontSize="13" fontWeight="500" fill="#7A7469">No action</text>
            <text x={W - m.r - 10} y={ySplit + 18} textAnchor="end" fontSize="13" fontWeight="600" fill="#3B624F">High performer: light check</text>

            {/* Axis labels */}
            <text x={(m.l + W - m.r) / 2} y={H - 12} textAnchor="middle" fontSize="13" fontWeight="500" fill="#7A7469">
              {view === "fair" ? "Excess attach (controlled z) →" : "Raw attach rate (uncontrolled z) →"}
            </text>
            <text
              x={16}
              y={(m.t + H - m.b) / 2}
              textAnchor="middle"
              fontSize="13"
              fontWeight="500"
              fill="#7A7469"
              transform={`rotate(-90 16 ${(m.t + H - m.b) / 2})`}
            >
              Conduct signals (missing disclosures + cancels) ↑
            </text>

            {/* Advisor dots (animated between Fair & Raw views) */}
            {advisors.map((adv) => {
              const xRaw = view === "fair" ? adv.z_controlled : adv.z_raw;
              const yRaw = conductY(adv);
              const cx = X(xRaw);
              const cy = Y(mapY(yRaw));
              const outsideNoAction = xRaw >= 3 || yRaw >= 2.5;
              const isSelected = adv.advisor_id === a.advisor_id;
              const fill = dotColor(adv, view);
              const off = labelOffset(adv);
              return (
                <g
                  key={adv.advisor_id}
                  className="fni-dot-group"
                  style={{ transform: `translate(${cx}px, ${cy}px)` }}
                  onClick={() => {
                    setPick(adv.advisor_id);
                    setMobileOpen(true);
                  }}
                >
                  <title>{`${adv.name} (${adv.advisor_id}) · ${adv.store} · Attach ${adv.attach_pct}% vs ${adv.expected_pct}%`}</title>
                  {isSelected && (
                    <circle cx={0} cy={0} r={11} fill="none" stroke="#1C1B19" strokeWidth="2" />
                  )}
                  {xRaw >= 3 && yRaw >= 2.5 ? (
                    <rect
                      x={-5.5}
                      y={-5.5}
                      width={11}
                      height={11}
                      transform="rotate(45)"
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  ) : (
                    <circle
                      cx={0}
                      cy={0}
                      r={outsideNoAction || isSelected ? 6.5 : 4.5}
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}
                  {outsideNoAction && (
                    <text
                      x={off.dx}
                      y={off.dy}
                      textAnchor={off.anchor}
                      fontSize="13"
                      fontWeight={isSelected ? "700" : "600"}
                      fill="#1C1B19"
                    >
                      {adv.name} ({adv.advisor_id.replace("FA-", "")})
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </section>

        {/* Selected advisor detail, stacked below the matrix (mobile bottom sheet) */}
        <DetailPanel
          desktopOpen={true}
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          title={`${a.name} · ${a.advisor_id}`}
          subtitle={`${a.store} · ${a.attach_pct}% attach vs ${a.expected_pct}% expected`}
        >
          <div className="stores-detail-grid has-why">
          <div className="stores-detail-main">
          <ActionCard
            card={{
              ...actionCardData,
              proof_tier: a.verdict === "conduct_review" ? "Exposure" : "Proven",
            }}
            title={a.verdict_label}
            why=""
            embedded={true}
            done={isDone}
            onDone={() => markDone(reviewId, "review_opened")}
            primaryLabel={isDone ? "Review opened · undo" : "Open review"}
          />

          {/* Two small stats: missing disclosures % & 30-day cancels % vs baseline */}
          <div className="fni-stat-pair" style={{ marginTop: 20 }}>
            <div>
              <div className="cap">Missing disclosures</div>
              <strong className="tnum" style={{ fontSize: 16 }}>
                {a.missing_disclosure_pct}%
              </strong>{" "}
              <span className="cap tnum">(vs {f.group_missing_disclosure_pct}%)</span>
            </div>
            <div>
              <div className="cap">30-day cancels</div>
              <strong className="tnum" style={{ fontSize: 16 }}>
                {a.cancel_rate_pct}%
              </strong>{" "}
              <span className="cap tnum">(vs {f.group_cancel_pct}%)</span>
            </div>
          </div>
          </div>

          {/* Where the excess sits: 4 customer group rows */}
          <div className="stores-detail-why">
            <h3 className="h-card">Where the excess sits</h3>
            <p className="cap" style={{ margin: "0 0 14px" }}>Actual vs expected attach, by customer group</p>
            <div className="fni-seg-list">
              {(a.segments || []).slice(0, 4).map((s) => (
                <Dumbbell
                  key={s.segment}
                  label={s.segment}
                  a={s.actual}
                  b={s.expected}
                  aLabel="Actual"
                  bLabel="Expected"
                  max={100}
                  fmt={(v) => `${v.toFixed(0)}%`}
                />
              ))}
            </div>
          </div>

          </div>
        </DetailPanel>
      </div>

      {/* Collapsed HowWeKnow: slope chart, advisor table, fairness results, time-to-detect, GLM method */}
      <HowWeKnow title="How we know">
        <div className="two-col">
          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>Raw report vs controlled GLM slope chart</h3>
            <SlopeStrip advisors={advisors} highlight={highlight} threshold={3} onPick={setPick} picked={a.advisor_id} />
          </div>

          <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
            <div>
              <h3 className="h-card" style={{ marginBottom: 6 }}>Vulnerable-group fairness (Holm-adjusted)</h3>
              {(f.fairness_traits || []).map((t) => (
                <div key={t.trait} className="seg-card-row" style={{ padding: "8px 0" }}>
                  <span>{t.trait}</span>
                  <span className="tnum">
                    <strong>{t.odds_ratio.toFixed(2)}×</strong> · Holm p={t.p_adj.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>

            {det && (
              <div className="tnum">
                <strong>Time to detect ({a.advisor_id}):</strong> GLM caught {mon(det.controlled)} · Raw report {mon(det.raw)}
              </div>
            )}

            <div>
              <h3 className="h-card" style={{ marginBottom: 4 }}>GLM method</h3>
              <p style={{ margin: 0 }}>
                {f.model.type} across {f.model.eligible_offers?.toLocaleString("en-IN")} eligible product offers. Weighted score: 25% unexplained attach, 45% missing disclosures, 30% 30-day cancellations. {f.model.regulatory_frame}.
              </p>
            </div>
          </div>
        </div>

        <div className="tbl-wrap" style={{ marginTop: 12 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Advisor</th>
                <th>Store</th>
                <th className="num">Attach / Exp</th>
                <th className="num">Raw z</th>
                <th className="num">Controlled z</th>
                <th className="num">Missing disc.</th>
                <th className="num">30d cancels</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {advisors.map((row) => (
                <tr key={row.advisor_id}>
                  <td><strong>{row.name}</strong> · {row.advisor_id}</td>
                  <td>{row.store}</td>
                  <td className="num">{row.attach_pct}% / {row.expected_pct}%</td>
                  <td className="num">{row.z_raw.toFixed(1)}</td>
                  <td className="num">{row.z_controlled.toFixed(1)}</td>
                  <td className="num">{row.missing_disclosure_pct}%</td>
                  <td className="num">{row.cancel_rate_pct}%</td>
                  <td>{row.verdict_label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HowWeKnow>
    </div>
  );
}
