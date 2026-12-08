// Formatting, UUID feedback, card lifecycle, and LogNormal AFT survival predictor.

export function inr(x, short = true) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  const v = Math.abs(Number(x));
  const sign = x < 0 ? "−" : "";
  if (short && v >= 1e7) return `${sign}₹${(v / 1e7).toFixed(2)} Cr`;
  if (short && v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(1)} L`;
  return `${sign}₹${Math.round(v).toLocaleString("en-IN")}`;
}

export function fmtMoneyUnit(x, rupeeUnit = "/mo") {
  if (x === null || x === undefined || Number.isNaN(x)) return null;
  const suffix = rupeeUnit === "once" || rupeeUnit === "one-time on today's lot" ? " once" : "/mo";
  return `${inr(x, true)}${suffix}`;
}

export const pct = (v, d = 0) => `${Number(v).toFixed(d)}%`;

export function fmtQ(q) {
  if (q === null || q === undefined || Number.isNaN(q)) return "—";
  const n = Number(q);
  if (n < 0.001) return "q < 0.001";
  return `q = ${n.toFixed(3)}`;
}

export function fmtKpi(kpi, v) {
  if (!kpi || v === null || v === undefined) return "—";
  switch (kpi.unit) {
    case "%": return `${Number(v).toFixed(1)}%`;
    case "min": return `${Math.round(v)} min`;
    case "/100": return `${Math.round(v)}`;
    case "₹": return inr(v);
    default: return String(v);
  }
}

export function proofKindFor(proofTier, risk = false) {
  if (risk || proofTier === "Exposure" || proofTier === "Risk" || proofTier === "Service risk") return "risk";
  if (proofTier && proofTier.toLowerCase().includes("proven") && !proofTier.includes("Estimate")) return "proven";
  return "estimate";
}

// Fast standard normal CDF (Abramowitz & Stegun 7.1.26 accuracy < 1.5e-7)
function normCdf(z) {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1.0 / (1.0 + 0.3275911 * x);
  const y = 1.0 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
  return 0.5 * (1.0 + sign * y);
}

/**
 * Evaluates XGBoost survival:aft trees exported by pipeline/days_to_sell.py.
 * Returns total median predicted days AND conditional expected remaining days [P25, P75].
 */
export function makePredictor(model) {
  const trees = model.trees.map((t) => {
    const map = new Map();
    const walk = (n) => { map.set(n.nodeid, n); (n.children || []).forEach(walk); };
    walk(t);
    return map;
  });
  const isAft = model.objective === "survival:aft";
  const baseLog = isAft ? Math.log(model.base_score) : model.base_score;
  const sigma = model.aft_sigma || 0.45;

  return (x, daysOnLot = 0) => {
    let s = baseLog;
    for (const map of trees) {
      let n = map.get(0);
      while (n.leaf === undefined) {
        const v = Math.fround(x[n.split]);
        n = map.get(v < Math.fround(n.split_condition) ? n.yes : n.no);
      }
      s += n.leaf;
    }
    if (!isAft) {
      return { totalMed: s, remExpected: s, p25: s * 0.75, p75: s * 1.25 };
    }
    const mu = s;
    const totalMed = Math.exp(mu);
    const d = Math.max(0, Number(daysOnLot || 0));
    const sD = d >= 1 ? Math.max(1.0 - normCdf((Math.log(d) - mu) / sigma), 1e-4) : 1.0;
    let sumCond = 0.0;
    let p25 = 1;
    let p75 = 1;
    let set25 = false;
    let set75 = false;
    const startT = Math.floor(d) + 1;
    for (let t = startT; t <= 365; t++) {
      const sT = 1.0 - normCdf((Math.log(t) - mu) / sigma);
      const cSurv = Math.min(1.0, Math.max(0.0, sT / sD));
      sumCond += cSurv;
      const step = t - startT + 1;
      if (!set25 && cSurv <= 0.75) { p25 = step; set25 = true; }
      if (!set75 && cSurv <= 0.25) { p75 = Math.max(p25 + 1, step); set75 = true; }
    }
    return {
      totalMed,
      remExpected: sumCond,
      p25,
      p75: Math.max(p25 + 1, p75),
    };
  };
}

export async function sendFeedback(card_id, outcome, reverts_event_id = null, note = null) {
  const rec = { card_id, outcome, reverts_event_id, note, ts: new Date().toLocaleString("en-IN") };
  try {
    const r = await fetch("/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Pulse-Role": "manager" },
      body: JSON.stringify({ card_id, outcome, reverts_event_id, note }),
    });
    if (r.ok) {
      const body = await r.json();
      return { ...rec, event_id: body.event_id, where: "api" };
    }
  } catch (e) { /* static preview fallback */ }
  try {
    const log = JSON.parse(localStorage.getItem("pulse-feedback") || "[]");
    log.push(rec);
    localStorage.setItem("pulse-feedback", JSON.stringify(log));
  } catch (e) { /* ignore */ }
  return { ...rec, where: "local" };
}

export async function transitionCard(card_id, stage, note = null) {
  try {
    const r = await fetch(`/api/cards/${encodeURIComponent(card_id)}/transition`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Pulse-Role": "manager" },
      body: JSON.stringify({ stage, note }),
    });
    if (r.ok) return await r.json();
  } catch (e) { /* offline fallback */ }
  return { ok: true, card_id, stage };
}

export function loadDone() {
  try { return JSON.parse(localStorage.getItem("pulse-done") || "{}"); } catch (e) { return {}; }
}
export function saveDone(d) {
  try { localStorage.setItem("pulse-done", JSON.stringify(d)); } catch (e) { /* ignore */ }
}
