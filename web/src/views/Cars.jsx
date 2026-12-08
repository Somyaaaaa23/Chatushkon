import React, { useEffect, useMemo, useState } from "react";
import { Bar } from "../charts.jsx";
import { EmptyState, HowWeKnow, PageHeader, StatStrip } from "../components/index.js";
import { inr } from "../util.js";

const MAIN_SLIDERS = [
  { key: "price_to_market_pct", label: "Price vs market", step: 0.5, fmt: (v) => `${v > 0 ? "+" : ""}${Number(v).toFixed(0)}%` },
  { key: "photo_count", label: "Photos", step: 1, fmt: (v) => `${Math.round(v)}` },
];

const EXTRA_SLIDERS = [
  { key: "listing_completeness_pct", label: "Listing completeness", step: 1, fmt: (v) => `${Math.round(v)}%` },
  { key: "photo_quality", label: "Photo quality", step: 1, fmt: (v) => `${Math.round(v)} / 5` },
];

function clampToRange(val, range, fallbackMin, fallbackMax) {
  const min = range?.min ?? fallbackMin;
  const max = range?.max ?? fallbackMax;
  return Math.min(max, Math.max(min, val));
}

export default function Cars({ data, model, predict, done, markDone }) {
  const d = data.dts;
  const ranges = d.observed_ranges || model?.observed_ranges || {};
  const lot = d.lot_summary || {};
  const bp = d.best_practice || {};

  const [store, setStore] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreLevers, setMoreLevers] = useState(false);

  const cars = useMemo(() => {
    const list = (d.flagged || []).filter((c) => !store || c.store_id === store);
    return [...list].sort((a, b) => (b.cost_at_risk || 0) - (a.cost_at_risk || 0));
  }, [d.flagged, store]);

  const [vid, setVid] = useState(() => cars[0]?.vehicle_id);
  const car = useMemo(() => cars.find((c) => c.vehicle_id === vid) || cars[0] || null, [cars, vid]);
  const [lv, setLv] = useState({});

  useEffect(() => {
    if (car) {
      setLv({
        price_to_market_pct: clampToRange(car.features.price_to_market_pct, ranges.price_to_market_pct, -12, 18),
        photo_count: clampToRange(car.features.photo_count, ranges.photo_count, 3, 40),
        has_interior_photos: car.features.has_interior_photos,
        listing_completeness_pct: clampToRange(car.features.listing_completeness_pct, ranges.listing_completeness_pct, 40, 100),
        photo_quality: clampToRange(car.features.photo_quality, ranges.photo_quality, 1, 5),
      });
    }
  }, [car?.vehicle_id]);

  const stores = useMemo(
    () => [...new Set((d.flagged || []).map((c) => c.store_id))].sort((a, b) => a - b),
    [d.flagged]
  );

  const statItems = [
    {
      label: "Holding cost / day (flagged)",
      value: `${inr(lot.holding_cost_flagged_per_day)}/d`,
      range: `${lot.flagged} flagged cars`,
    },
    {
      label: "Excess cost on today's lot",
      value: inr(lot.cost_at_risk),
      tier: "Estimate",
      range: "one-time",
    },
  ];

  const sv = useMemo(
    () => [...(d.store_view || [])].sort((a, b) => (b.cost_at_risk_per_car || 0) - (a.cost_at_risk_per_car || 0)),
    [d.store_view]
  );

  const shapRows = useMemo(
    () => Object.entries(d.importance_days || {}).sort((a, b) => b[1] - a[1]).slice(0, 8),
    [d.importance_days]
  );

  if (!car) {
    return (
      <div>
        <PageHeader
          title="0 cars overdue at this store"
          subtitle="Which cars need attention today, and what fix takes the most days off?"
        />
        <EmptyState
          title="No overdue cars match this filter"
          action={<button type="button" className="btn-sec" onClick={() => setStore(0)}>Show all stores</button>}
        />
      </div>
    );
  }

  const x = { ...car.features, ...lv };
  const resNow = predict(car.features, car.days_on_lot);
  const resAfter = predict(x, car.days_on_lot);
  const remNow = resNow.remExpected;
  const remAfter = resAfter.remExpected;
  const daysSaved = Math.max(0, Math.round(remNow - remAfter));
  const rupeesSaved = Math.max(0, remNow - remAfter) * car.holding_cost_per_day;

  const setLever = (key, rawVal) => {
    const r = ranges[key];
    const clamped = clampToRange(rawVal, r, -20, 100);
    setLv((prev) => ({ ...prev, [key]: clamped }));
  };

  const applyBest = () => {
    setLv({
      price_to_market_pct: clampToRange(Math.min(car.features.price_to_market_pct, 0), ranges.price_to_market_pct, -12, 18),
      photo_count: clampToRange(bp.photo_count ?? 24, ranges.photo_count, 3, 40),
      has_interior_photos: bp.has_interior_photos ?? 1,
      listing_completeness_pct: clampToRange(bp.listing_completeness_pct ?? 95, ranges.listing_completeness_pct, 40, 100),
      photo_quality: clampToRange(bp.photo_quality ?? 4, ranges.photo_quality, 1, 5),
    });
  };

  const resetLevers = () => {
    setLv({
      price_to_market_pct: clampToRange(car.features.price_to_market_pct, ranges.price_to_market_pct, -12, 18),
      photo_count: clampToRange(car.features.photo_count, ranges.photo_count, 3, 40),
      has_interior_photos: car.features.has_interior_photos,
      listing_completeness_pct: clampToRange(car.features.listing_completeness_pct, ranges.listing_completeness_pct, 40, 100),
      photo_quality: clampToRange(car.features.photo_quality, ranges.photo_quality, 1, 5),
    });
  };

  const allSliderKeys = [...MAIN_SLIDERS, ...EXTRA_SLIDERS];
  const outsideHistorical = allSliderKeys.filter((s) => {
    const r = ranges[s.key];
    const v = lv[s.key] ?? car.features[s.key];
    return r && (v <= r.min || v >= r.max || v < r.p05 || v > r.p95);
  });

  const topLevers = (car.levers || []).filter((l) => l.days_vs_best_practice >= 1).slice(0, 3);
  const maxBarDays = Math.max(...topLevers.map((l) => l.days_vs_best_practice), 5);

  const p25Total = car.days_on_lot + resNow.p25;
  const p75Total = car.days_on_lot + resNow.p75;
  const nowTotal = car.days_on_lot + remNow;
  const afterTotal = car.days_on_lot + remAfter;
  const maxTimeline = Math.max(p75Total, nowTotal, afterTotal, 60) * 1.05;

  const id = `car-${car.vehicle_id}`;
  const isDone = !!done[id];

  const renderSlider = (s) => {
    const r = ranges[s.key] || { min: 0, max: 100 };
    const val = lv[s.key] ?? car.features[s.key];
    return (
      <label key={s.key} className="cars-slider-label" htmlFor={`wi-${s.key}`}>
        <span style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
          <span className="cap">{s.label}</span>
          <strong className="tnum">{s.fmt(val)}</strong>
        </span>
        <input
          id={`wi-${s.key}`}
          type="range"
          min={r.min}
          max={r.max}
          step={s.step}
          value={val}
          onChange={(e) => setLever(s.key, Number(e.target.value))}
        />
      </label>
    );
  };

  return (
    <div>
      <PageHeader
        title={`${lot.flagged} cars are past their expected sale date`}
        subtitle="Which cars need attention today, and what fix takes the most days off?"
        right={
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className="cap">Store</span>
            <select
              id="car-store"
              aria-label="Filter cars by store"
              className="persona-select"
              value={store}
              onChange={(e) => {
                const s = Number(e.target.value);
                setStore(s);
                const first = (d.flagged || []).find((c) => !s || c.store_id === s);
                if (first) setVid(first.vehicle_id);
                setMobileOpen(false);
              }}
            >
              <option value={0}>All stores</option>
              {stores.map((s) => (
                <option key={s} value={s}>Store {s}</option>
              ))}
            </select>
          </label>
        }
      />

      <StatStrip items={statItems} />

      <div className="cars-layout">
        {/* Left 35%: Sorted overdue list (~8 rows visible, scroll inside panel) */}
        <section className="cars-list-card" aria-label="Overdue cars sorted by excess cost">
          <div className="cars-list-scroll">
            {cars.map((c) => {
              const active = c.vehicle_id === car.vehicle_id;
              const topLever = c.levers?.[0]?.lever || "Review listing";
              return (
                <button
                  key={c.vehicle_id}
                  type="button"
                  className={`car-row-btn ${active ? "on" : ""}`}
                  onClick={() => {
                    setVid(c.vehicle_id);
                    setMobileOpen(true);
                  }}
                >
                  <div className="car-row-top">
                    <strong style={{ fontSize: 15, color: "var(--ink)" }}>{c.title}</strong>
                    <span className="cap tnum" style={{ whiteSpace: "nowrap" }}>
                      {c.days_on_lot} d / {Math.round(c.best_practice_total)} d expected
                    </span>
                  </div>
                  <div className="car-row-meta">
                    <span>{c.store}</span>
                    <span className="car-lever-chip">{topLever}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right 65%: Detail + Timeline + Top 3 levers + What-If (Full-height sheet on mobile) */}
        <section
          className={`cars-detail-card ${mobileOpen ? "is-mobile-open" : "cars-detail-desktop-only"}`}
          aria-label="Selected car detail and what-if simulator"
        >
          <div className="cars-mobile-sheet-head">
            <strong style={{ fontSize: 15 }}>{car.title}</strong>
            <button type="button" className="btn-sec sm" onClick={() => setMobileOpen(false)}>
              Back to list
            </button>
          </div>

          <div>
            <h2 className="h-sec" style={{ margin: "0 0 4px" }}>{car.title}</h2>
            <div className="cap tnum" style={{ fontSize: 15 }}>
              {car.store} · {car.odometer_km.toLocaleString("en-IN")} km · ₹{car.list_price_lakh.toFixed(2)} L vs ₹{car.market_price_lakh.toFixed(2)} L market
            </div>
          </div>

          {/* Timeline bar (max 2 labels; rest in tooltip) */}
          <div
            className="cars-tl-wrap"
            title={`50% expected sale band: day ${Math.round(p25Total)}–${Math.round(p75Total)} (P25–P75). Best-practice remaining: +${Math.round(car.best_practice_forecast)} d.`}
          >
            <div className="cars-tl-labels">
              <span>{car.days_on_lot} d on lot</span>
              <span>Expected +{Math.round(remNow)} d remaining</span>
            </div>
            <div className="cars-tl-track">
              <div
                className="cars-tl-band"
                style={{
                  left: `${(p25Total / maxTimeline) * 100}%`,
                  width: `${Math.max(2, ((p75Total - p25Total) / maxTimeline) * 100)}%`,
                }}
              />
              <div className="cars-tl-elapsed" style={{ width: `${(car.days_on_lot / maxTimeline) * 100}%` }} />
              <div className="cars-tl-mark" style={{ left: `${(nowTotal / maxTimeline) * 100}%` }} />
              {Math.abs(remAfter - remNow) >= 1 && (
                <div className="cars-tl-mark after" style={{ left: `${(afterTotal / maxTimeline) * 100}%` }} />
              )}
            </div>
          </div>

          {/* What's slowing it: top 3 levers >= 1 day */}
          {topLevers.length > 0 && (
            <div>
              <h3 className="h-card" style={{ marginBottom: 8 }}>What&rsquo;s slowing it</h3>
              {topLevers.map((l) => (
                <Bar
                  key={l.key}
                  label={l.lever}
                  value={l.days_vs_best_practice}
                  max={maxBarDays}
                  fmt={(v) => `+${v.toFixed(1)} d`}
                  tone="warn"
                />
              ))}
            </div>
          )}

          {/* What-if: 3 main controls visible + "More levers" */}
          <div style={{ display: "grid", gap: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <h3 className="h-card" style={{ margin: 0 }}>What-if simulator</h3>
              <button type="button" className="btn-txt" style={{ fontSize: 14 }} onClick={() => setMoreLevers((m) => !m)}>
                {moreLevers ? "Fewer levers" : "More levers"}
              </button>
            </div>

            <div className="cars-whatif-grid">
              {MAIN_SLIDERS.map(renderSlider)}
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 15, minHeight: 44, cursor: "pointer" }} htmlFor="wi-interior">
                <input
                  id="wi-interior"
                  type="checkbox"
                  checked={!!(lv.has_interior_photos ?? car.features.has_interior_photos)}
                  onChange={(e) => setLv((prev) => ({ ...prev, has_interior_photos: e.target.checked ? 1 : 0 }))}
                />
                <span>Interior photos</span>
              </label>
            </div>

            {moreLevers && (
              <div className="cars-whatif-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                {EXTRA_SLIDERS.map(renderSlider)}
              </div>
            )}

            {outsideHistorical.length > 0 && (
              <div className="cap" style={{ color: "var(--warning)", fontWeight: 600 }}>
                Outside historical data ({outsideHistorical.map((o) => o.label).join(", ")}).
              </div>
            )}

            <div className="cars-result-bar sticky-mobile-result" aria-live="polite">
              <div>
                <div className="cars-result-big">
                  {daysSaved} fewer days · {inr(rupeesSaved)} saved
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn-sec sm" onClick={resetLevers}>Reset</button>
                <button type="button" className="btn-sec sm" onClick={applyBest}>Apply best practice</button>
                <button type="button" className={isDone ? "btn-sec" : "btn-pri"} onClick={() => markDone(id, "listing_fix_sent")}>
                  {isDone ? "Sent · undo" : "Send fix to manager"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Collapsed HowWeKnow */}
      <HowWeKnow title="How we know">
        <div className="two-col">
          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>Overdue exposure per car by store</h3>
            {sv.map((s, idx) => (
              <Bar
                key={s.store_id}
                label={s.store}
                value={s.cost_at_risk_per_car}
                max={sv[0]?.cost_at_risk_per_car || 1}
                fmt={(v) => `${inr(v)}/car`}
                tone={idx === 0 ? "warn" : "acc"}
              />
            ))}
          </div>

          <div>
            <h3 className="h-card" style={{ marginBottom: 8 }}>Global SHAP importance (days)</h3>
            {shapRows.map(([name, val]) => (
              <Bar
                key={name}
                label={name}
                value={val}
                max={shapRows[0]?.[1] || 1}
                fmt={(v) => `${v.toFixed(1)} d`}
              />
            ))}
          </div>
        </div>

        <div className="tnum" style={{ display: "grid", gap: 6, marginTop: 12 }}>
          <div>
            <strong>Model accuracy:</strong> C-index {d.model.c_index} · uncensored MAE {d.model.mae_days} d vs naive {d.model.naive_mae_days} d ({d.model.mae_improvement_pct}% better) · 50% interval coverage {d.model.interval_coverage_50_pct}%.
          </div>
          <div>
            <strong>Holding-cost formula:</strong> {lot.monthly_flow_formula}
          </div>
          <div>
            <strong>Censoring &amp; snapshot rule:</strong> {d.model.train_serve_note} ({d.model.production_censored_pct}% unsold listings censored in survival:aft without dropping active cars.)
          </div>
        </div>
      </HowWeKnow>
    </div>
  );
}
