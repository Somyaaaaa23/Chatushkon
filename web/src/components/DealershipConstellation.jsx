import React, { useMemo, useState } from "react";
import { inr } from "../util.js";

/**
 * Actual geographical coordinates (lat, lon) for the 12 Rajasthan & Gurugram dealerships.
 * Used strictly in Geographic View without inventing locations.
 */
const STORE_COORDS = {
  1: { lat: 26.8549, lon: 75.8243 }, // Malviya Nagar, Jaipur
  2: { lat: 26.9124, lon: 75.7440 }, // Vaishali Nagar, Jaipur
  3: { lat: 26.8340, lon: 75.7980 }, // Tonk Road, Jaipur
  4: { lat: 26.7820, lon: 75.8280 }, // Sitapura, Jaipur
  5: { lat: 28.4190, lon: 77.0390 }, // Sohna Road, Gurugram
  6: { lat: 26.8090, lon: 75.8620 }, // Jagatpura, Jaipur
  7: { lat: 26.4499, lon: 74.6399 }, // Ajmer
  8: { lat: 25.2138, lon: 75.8648 }, // Kota
  9: { lat: 27.6094, lon: 75.1398 }, // Sikar
  10: { lat: 27.5530, lon: 76.6346 }, // Alwar
  11: { lat: 25.3407, lon: 74.6313 }, // Bhilwara
  12: { lat: 28.1289, lon: 75.3995 }, // Jhunjhunu
};

// Simplified geographic outline of eastern Rajasthan + NCR corridor in lat/lon space
const REGION_OUTLINE = [
  [28.55, 75.0], [28.62, 76.1], [28.55, 77.25], [27.95, 77.35],
  [27.2, 77.38], [26.6, 77.2], [25.8, 76.7], [24.85, 76.5],
  [24.6, 75.6], [24.75, 74.5], [25.3, 73.9], [26.3, 73.7],
  [27.4, 73.8], [28.2, 74.3],
];

const SEVERITY_STYLE = {
  critical: { fill: "#F3EADF", stroke: "#A3434F", dot: "#A3434F", label: "Action / outlier" },
  warning: { fill: "#FBF3E8", stroke: "#AF7A30", dot: "#AF7A30", label: "Watch / lag" },
  healthy: { fill: "#EAF1EC", stroke: "#3E6A54", dot: "#3E6A54", label: "In line" },
  neutral: { fill: "#F4F2F6", stroke: "#B4AEA3", dot: "#948E83", label: "Partial data" },
};

export function summarizeStoreHealth(store, data) {
  const sid = store.store_id;
  const cells = (data.benchmark?.cells || []).filter((c) => c.store_id === sid);
  const vol = data.benchmark?.store_volumes?.[String(sid)] || { enquiries: (store.monthly_enquiries || 250) * 3 };
  const outliers = cells.filter((c) => c.flag_peer);
  const behind = cells.filter((c) => !c.flag_peer && c.status !== "insufficient_data" && c.severity_peer >= 1.2);
  const insuff = cells.filter((c) => c.status === "insufficient_data");
  const rootCauses = (data.benchmark?.root_causes || []).filter((r) => r.store_id === sid);
  const overdueCars = (data.dts?.flagged || []).filter((c) => c.store_id === sid);
  const fniCards = (data.fni?.cards || []).filter((c) => c.store_id === sid);
  const dtsRows = data.dts?.store_view || [];
  const dtsStore = dtsRows.find((x) => x.store_id === sid);
  const topDtsStoreId = [...dtsRows].sort((a, b) => (b.cost_at_risk_per_car || 0) - (a.cost_at_risk_per_car || 0))[0]?.store_id;

  const maxAbsZ = cells.reduce((acc, c) => {
    if (c.status === "insufficient_data") return acc;
    return Math.max(acc, Math.abs(c.z_peer || 0));
  }, 0);

  let status = "healthy";
  if (outliers.length > 0 || fniCards.length > 0) status = "critical";
  else if (behind.length > 0 || sid === topDtsStoreId) status = "warning";
  else if (cells.length === 0 || (insuff.length > 0 && outliers.length === 0 && behind.length === 0)) status = "neutral";

  const leadCell = cells.find((c) => c.kpi === "lead_response_min");
  const closeCell = cells.find((c) => c.kpi === "close_rate");
  const promCell = cells.find((c) => c.kpi === "promise_miss_rate");

  const rupeeOpp =
    rootCauses.reduce((s, r) => s + (r.rupee_gap_per_month || 0), 0) ||
    (fniCards.length > 0 ? Math.round((data.fni?.exposure_per_month || 0) / Math.max(1, (data.fni?.cards || []).length)) : 0);

  const anomalyCount = outliers.length + fniCards.length + (sid === topDtsStoreId ? 1 : 0);

  return {
    store,
    sid,
    vol,
    cells,
    outliers,
    behind,
    insuff,
    rootCauses,
    overdueCars,
    fniCards,
    leadCell,
    closeCell,
    promCell,
    maxAbsZ,
    status,
    rupeeOpp,
    anomalyCount,
    isTopAgeing: sid === topDtsStoreId,
  };
}

export default function DealershipConstellation({
  data,
  selectedStoreId,
  onSelectStore,
  onOpenEvidence,
}) {
  const [mode, setMode] = useState("network"); // "network" | "geo" | "performance"
  const [geoZoom, setGeoZoom] = useState("all"); // "all" | "jaipur"
  const [hoveredId, setHoveredId] = useState(null);

  const stores = data.stores || [];
  const storeSummaries = useMemo(
    () => stores.map((s) => summarizeStoreHealth(s, data)),
    [stores, data]
  );

  const minVol = Math.min(...storeSummaries.map((s) => s.vol.enquiries || 500));
  const maxVol = Math.max(...storeSummaries.map((s) => s.vol.enquiries || 1700));
  const nodeRadius = (enq) => {
    const t = (enq - minVol) / (maxVol - minVol || 1);
    return 14 + t * 10; // 14..24 px based strictly on enquiry volume
  };

  // SVG viewBox geometry
  const W = 720;
  const H = 430;
  const cx = W / 2;
  const cy = H / 2 + 4;

  // Compute coordinates for each visualization mode
  const positions = useMemo(() => {
    const out = {};
    if (mode === "network") {
      const metros = storeSummaries.filter((s) => s.store.tier === "Metro");
      const tier2 = storeSummaries.filter((s) => s.store.tier !== "Metro");
      metros.forEach((s, i) => {
        const ang = (-Math.PI / 2) + (i * 2 * Math.PI) / metros.length;
        out[s.sid] = { x: cx + Math.cos(ang) * 116, y: cy + Math.sin(ang) * 102 };
      });
      tier2.forEach((s, i) => {
        const ang = (-Math.PI / 2) + Math.PI / 6 + (i * 2 * Math.PI) / tier2.length;
        out[s.sid] = { x: cx + Math.cos(ang) * 238, y: cy + Math.sin(ang) * 168 };
      });
    } else if (mode === "geo") {
      const bounds =
        geoZoom === "jaipur"
          ? { minLat: 26.74, maxLat: 26.95, minLon: 75.70, maxLon: 75.92 }
          : { minLat: 24.55, maxLat: 28.68, minLon: 73.75, maxLon: 77.38 };
      const pad = { l: 58, r: 58, t: 36, b: 36 };
      const jaipurMicroFan = {
        1: [0, -30],
        2: [-32, -8],
        3: [-24, 24],
        4: [12, 28],
        6: [32, -8],
      };
      storeSummaries.forEach((s) => {
        const c = STORE_COORDS[s.sid] || { lat: 26.9, lon: 75.8 };
        let x = pad.l + ((c.lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * (W - pad.l - pad.r);
        let y = pad.t + (1 - (c.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * (H - pad.t - pad.b);
        if (geoZoom === "all" && jaipurMicroFan[s.sid]) {
          x += jaipurMicroFan[s.sid][0];
          y += jaipurMicroFan[s.sid][1];
        }
        out[s.sid] = { x, y, clipped: c.lat < bounds.minLat || c.lat > bounds.maxLat || c.lon < bounds.minLon || c.lon > bounds.maxLon };
      });
    } else {
      // Performance view: X = Lead response (min, reversed or left->right fast->slow), Y = Close rate (%)
      const pad = { l: 64, r: 44, t: 36, b: 52 };
      const respVals = storeSummaries.map((s) => s.leadCell?.value ?? 25);
      const closeVals = storeSummaries.map((s) => s.closeCell?.value ?? 8);
      const xMin = Math.min(12, ...respVals) - 2;
      const xMax = Math.max(50, ...respVals) + 3;
      const yMin = Math.max(2, Math.min(...closeVals) - 1.5);
      const yMax = Math.max(14, ...closeVals) + 1.5;
      storeSummaries.forEach((s) => {
        const resp = s.leadCell?.value ?? 25;
        const close = s.closeCell?.value ?? 8;
        const x = pad.l + ((resp - xMin) / (xMax - xMin || 1)) * (W - pad.l - pad.r);
        const y = pad.t + (1 - (close - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
        out[s.sid] = { x, y };
      });
    }
    return out;
  }, [mode, geoZoom, storeSummaries]);

  const hovered = storeSummaries.find((s) => s.sid === hoveredId) || null;
  const metroLeadMed = storeSummaries.find((s) => s.store.tier === "Metro")?.leadCell?.peer_median ?? 22;
  const metroCloseMed = storeSummaries.find((s) => s.store.tier === "Metro")?.closeCell?.peer_median ?? 9.5;

  const projectGeoPoint = (lat, lon) => {
    const bounds =
      geoZoom === "jaipur"
        ? { minLat: 26.74, maxLat: 26.95, minLon: 75.70, maxLon: 75.92 }
        : { minLat: 24.55, maxLat: 28.68, minLon: 73.75, maxLon: 77.38 };
    const pad = { l: 58, r: 58, t: 36, b: 36 };
    const x = pad.l + ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * (W - pad.l - pad.r);
    const y = pad.t + (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * (H - pad.t - pad.b);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const criticalCount = storeSummaries.filter((s) => s.status === "critical").length;

  return (
    <section className="card cc-constellation" aria-label="Dealership Constellation">
      <div className="cc-panel-head">
        <div>
          <div className="cc-kicker">Dealership constellation</div>
          <h2 className="h-sec" style={{ margin: "4px 0 0" }}>
            {criticalCount} dealerships need review; peers separate true lag from city tier
          </h2>
        </div>

        <div className="cc-constellation-controls">
          <div className="seg" role="tablist" aria-label="Constellation visualization mode">
            {[
              { id: "network", label: "Network" },
              { id: "geo", label: "Geographic" },
              { id: "performance", label: "Performance" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={mode === m.id ? "on" : ""}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === "geo" && (
            <button
              type="button"
              className="btn-sec sm"
              onClick={() => setGeoZoom((z) => (z === "all" ? "jaipur" : "all"))}
            >
              {geoZoom === "all" ? "Zoom Jaipur (5)" : "Full Rajasthan"}
            </button>
          )}

          {selectedStoreId !== null && (
            <button
              type="button"
              className="btn-sec sm"
              onClick={() => onSelectStore(null)}
            >
              Reset network
            </button>
          )}
        </div>
      </div>

      <div className="cc-constellation-stage">
        <svg viewBox={`0 0 ${W} ${H}`} className="cc-constellation-svg" role="img" aria-label={`Interactive 12-dealership ${mode} map`}>
          {/* Precision architectural corner framing */}
          <path d="M12 24V12H24M696 12H708V24M12 406V418H24M696 418H708V406" stroke="#C9C0CE" strokeWidth="1.2" fill="none" />

          {mode === "network" && (
            <g>
              {/* Concentric instrumentation rings */}
              <ellipse cx={cx} cy={cy} rx="116" ry="102" fill="none" stroke="#E7E1D6" strokeWidth="1" strokeDasharray="3 4" />
              <ellipse cx={cx} cy={cy} rx="238" ry="168" fill="none" stroke="#E7E1D6" strokeWidth="1" />
              <text x={cx - 126} y={cy - 92} textAnchor="end" className="cc-svg-ring-label">METRO COHORT (6)</text>
              <text x={cx - 246} y={cy - 142} textAnchor="end" className="cc-svg-ring-label">TIER-2/3 COHORT (6)</text>

              {/* Radial connection lines from Chaturkon Core to every store */}
              {storeSummaries.map((s) => {
                const pos = positions[s.sid];
                const isSel = selectedStoreId === s.sid;
                const st = SEVERITY_STYLE[s.status];
                return (
                  <line
                    key={`spoke-${s.sid}`}
                    x1={cx}
                    y1={cy}
                    x2={pos.x}
                    y2={pos.y}
                    stroke={isSel ? "#1F3A5F" : s.status === "critical" ? "#DFB3B9" : "#E7E1D6"}
                    strokeWidth={isSel ? 2 : 1.1}
                    strokeDasharray={s.status === "neutral" ? "3 3" : undefined}
                    className="cc-const-anim"
                  />
                );
              })}

              {/* Center Chaturkon Intelligence Engine */}
              <g
                className="cc-const-core"
                onClick={() => onSelectStore(null)}
                style={{ cursor: "pointer" }}
              >
                <circle cx={cx} cy={cy} r="36" fill="#FFFEFB" stroke="#1F3A5F" strokeWidth="1.5" />
                <circle cx={cx} cy={cy} r="29" fill="#E7ECF3" stroke="#D8CFE6" strokeWidth="1" />
                <text x={cx} y={cy - 3} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1C1B19" letterSpacing="0.06em">CHATURKON</text>
                <text x={cx} y={cy + 10} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#1F3A5F">12 STORES</text>
              </g>
            </g>
          )}

          {mode === "geo" && (
            <g>
              {/* Subtle geographic graticule */}
              {[25.5, 26.5, 27.5, 28.5].map((lat) => {
                const p1 = projectGeoPoint(lat, 73.75).split(",");
                const p2 = projectGeoPoint(lat, 77.38).split(",");
                return (
                  <g key={`lat-${lat}`}>
                    <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#EFEAE1" strokeWidth="1" />
                    {geoZoom === "all" && (
                      <text x="16" y={Number(p1[1]) + 3} className="cc-svg-ring-label">{lat}°N</text>
                    )}
                  </g>
                );
              })}
              {geoZoom === "all" && (
                <polygon
                  points={REGION_OUTLINE.map(([la, lo]) => projectGeoPoint(la, lo)).join(" ")}
                  fill="#FFFEFB"
                  stroke="#D7CFC2"
                  strokeWidth="1.2"
                />
              )}
              <text x="28" y="28" className="cc-svg-ring-label">
                {geoZoom === "jaipur" ? "JAIPUR METRO CLUSTER · ACTUAL COORDS" : "RAJASTHAN & NCR NETWORK · ACTUAL COORDS"}
              </text>
              {/* Connect stores inside Jaipur hub lightly in full view */}
              {geoZoom === "all" && storeSummaries.map((s) => {
                const pos = positions[s.sid];
                const isSel = selectedStoreId === s.sid;
                const origin = positions[1];
                return (
                  <line
                    key={`geo-link-${s.sid}`}
                    x1={origin.x}
                    y1={origin.y}
                    x2={pos.x}
                    y2={pos.y}
                    stroke={isSel ? "#1F3A5F" : "#ECE4E8"}
                    strokeWidth={isSel ? 1.8 : 0.9}
                  />
                );
              })}
            </g>
          )}

          {mode === "performance" && (
            <g>
              <line x1="64" y1="378" x2="676" y2="378" stroke="#D7CFC2" strokeWidth="1.2" />
              <line x1="64" y1="36" x2="64" y2="378" stroke="#D7CFC2" strokeWidth="1.2" />
              {/* Reference lines for Metro Peer Medians */}
              {(() => {
                const pad = { l: 64, r: 44, t: 36, b: 52 };
                const respVals = storeSummaries.map((s) => s.leadCell?.value ?? 25);
                const closeVals = storeSummaries.map((s) => s.closeCell?.value ?? 8);
                const xMin = Math.min(12, ...respVals) - 2;
                const xMax = Math.max(50, ...respVals) + 3;
                const yMin = Math.max(2, Math.min(...closeVals) - 1.5);
                const yMax = Math.max(14, ...closeVals) + 1.5;
                const xRef = pad.l + ((metroLeadMed - xMin) / (xMax - xMin || 1)) * (W - pad.l - pad.r);
                const yRef = pad.t + (1 - (metroCloseMed - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
                return (
                  <g>
                    <line x1={xRef} y1={pad.t} x2={xRef} y2={H - pad.b} stroke="#B4AEA3" strokeWidth="1.2" strokeDasharray="4 4" />
                    <line x1={pad.l} y1={yRef} x2={W - pad.r} y2={yRef} stroke="#B4AEA3" strokeWidth="1.2" strokeDasharray="4 4" />
                    <text x={xRef + 6} y={pad.t + 12} className="cc-svg-ring-label">Metro median {metroLeadMed}m</text>
                    <text x={W - pad.r - 4} y={yRef - 6} textAnchor="end" className="cc-svg-ring-label">Metro close {metroCloseMed}%</text>
                  </g>
                );
              })()}
              <text x={W / 2} y="410" textAnchor="middle" className="cc-svg-ring-label">
                LEAD RESPONSE TIME (MINUTES, LEFT IS FASTER) →
              </text>
              <text x="20" y={H / 2} textAnchor="middle" transform={`rotate(-90 20 ${H / 2})`} className="cc-svg-ring-label">
                CLOSE RATE (%) →
              </text>
            </g>
          )}

          {/* Dealership Nodes */}
          {storeSummaries.map((s) => {
            const pos = positions[s.sid];
            if (!pos || pos.clipped) return null;
            const r = nodeRadius(s.vol.enquiries || 800);
            const st = SEVERITY_STYLE[s.status];
            const isSel = selectedStoreId === s.sid;
            const isHov = hoveredId === s.sid;
            const ringR = r + 5 + Math.min(4, s.maxAbsZ * 0.7);
            const showLabel =
              mode !== "geo" ||
              geoZoom === "jaipur" ||
              s.store.tier !== "Metro" ||
              s.sid === 5 ||
              s.sid === 4;

            return (
              <g
                key={s.sid}
                transform={`translate(${pos.x}, ${pos.y})`}
                className={`cc-const-node ${isSel ? "is-selected" : ""}`}
                tabIndex={0}
                role="button"
                aria-label={`${s.store.label}, ${s.store.city}, ${st.label}${s.anomalyCount ? `, ${s.anomalyCount} anomalies` : ""}`}
                onClick={() => onSelectStore(s.sid)}
                onMouseEnter={() => setHoveredId(s.sid)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(s.sid)}
                onBlur={() => setHoveredId(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectStore(s.sid);
                  }
                }}
                style={{ cursor: "pointer" }}
              >
                {/* Subtle pulse on newly flagged critical anomalies */}
                {s.status === "critical" && (
                  <circle cx="0" cy="0" r={ringR + 4} fill="none" stroke="#A3434F" strokeWidth="1.2" className="cc-node-pulse" />
                )}

                {/* Outer deviation / selection halo */}
                <circle
                  cx="0"
                  cy="0"
                  r={ringR}
                  fill={isSel ? "#E7ECF3" : "none"}
                  stroke={isSel ? "#1F3A5F" : st.stroke}
                  strokeWidth={isSel ? 2 : 1.1}
                  strokeDasharray={s.status === "neutral" ? "3 2" : undefined}
                  opacity={isSel || isHov || s.status !== "healthy" ? 1 : 0.45}
                />

                {/* Primary node body */}
                <circle
                  cx="0"
                  cy="0"
                  r={r}
                  fill={st.fill}
                  stroke={isSel ? "#1F3A5F" : st.stroke}
                  strokeWidth={isSel ? 2.2 : 1.5}
                />

                {/* Store number inside node */}
                <text x="0" y="4" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1C1B19" className="tnum">
                  {String(s.sid).padStart(2, "0")}
                </text>

                {/* Anomaly count micro-marker */}
                {s.anomalyCount > 0 && (
                  <g transform={`translate(${r * 0.72}, ${-r * 0.72})`}>
                    <circle cx="0" cy="0" r="7" fill={s.status === "critical" ? "#A3434F" : "#AF7A30"} stroke="#FFFFFF" strokeWidth="1.5" />
                    <text x="0" y="3" textAnchor="middle" fontSize="9" fontWeight="700" fill="#FFFFFF">
                      {s.anomalyCount}
                    </text>
                  </g>
                )}

                {/* City / store name caption */}
                {showLabel && (
                  <text
                    x="0"
                    y={mode === "geo" && geoZoom === "all" && s.sid === 12 ? -(ringR + 8) : ringR + 13}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isSel ? "700" : "500"}
                    fill={isSel ? "#152A47" : "#1C1B19"}
                    style={{ paintOrder: "stroke", stroke: "#F8F5EF", strokeWidth: 3.5 }}
                  >
                    {mode === "geo" && geoZoom === "all" && s.sid === 4 ? "Jaipur Metro (5)" : s.store.store_name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating porcelain-glass hover tooltip */}
        {hovered && positions[hovered.sid] && !positions[hovered.sid].clipped && (
          <div
            className="cc-const-tip"
            style={{
              left: `${Math.min(72, Math.max(4, (positions[hovered.sid].x / W) * 100 - 12))}%`,
              top: `${Math.max(4, (positions[hovered.sid].y / H) * 100 - 24)}%`,
            }}
          >
            <div className="cc-const-tip-head">
              <strong>{hovered.store.label}</strong>
              <span>{hovered.store.city} · {hovered.store.tier}</span>
            </div>
            <div className="cc-const-tip-grid">
              <div>
                <span>Enquiries (3M)</span>
                <strong className="tnum">{hovered.vol.enquiries.toLocaleString("en-IN")}</strong>
              </div>
              <div>
                <span>Lead call</span>
                <strong className="tnum">{hovered.leadCell ? `${Math.round(hovered.leadCell.value)}m` : "—"}</strong>
              </div>
              <div>
                <span>Close rate</span>
                <strong className="tnum">{hovered.closeCell ? `${hovered.closeCell.value.toFixed(1)}%` : "—"}</strong>
              </div>
              {hovered.rupeeOpp > 0 && (
                <div>
                  <span>Est. impact</span>
                  <strong className="tnum">{inr(hovered.rupeeOpp)}/mo</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom instrumentation bar: legend + selected shortcut */}
      <div className="cc-const-foot">
        <div className="cc-legend-row">
          {Object.entries(SEVERITY_STYLE).map(([k, v]) => (
            <span key={k} className="cc-legend-item">
              <i
                style={{
                  background: v.fill,
                  borderColor: v.stroke,
                  borderStyle: k === "neutral" ? "dashed" : "solid",
                }}
              />
              {v.label}
            </span>
          ))}
          <span className="cc-legend-note">Node size = 3M enquiry volume · Outer ring = peer deviation</span>
        </div>

        {selectedStoreId !== null && (
          <button
            type="button"
            className="btn-txt"
            style={{ minHeight: 32, fontSize: 14 }}
            onClick={() => onOpenEvidence && onOpenEvidence(selectedStoreId)}
          >
            Open Store {selectedStoreId} evidence →
          </button>
        )}
      </div>
    </section>
  );
}
