# Chaturkon — End-to-End Engineering & Product Walkthrough

**From Relational SQLite & Anti-Leakage Statistics to Every Screen in the Command Center**  
*Observe. Understand. Decide. Act.*

This document walks through the entire **Chaturkon** stack from database generation through statistical modeling, API governance, and every UI screen ("slide"), explaining both **what we built** and **why it outperforms standard dealership BI dashboards**.

---

## 1. System Architecture at a Glance

```text
dataset final/                    pipeline/                         artifacts/                  api/                 web/
──────────────                    ─────────                         ──────────                  ────                 ────
generate.py                       churn.py (XGB + Uplift + KM)      pulse.json (validated)      main.py (FastAPI)    3-Panel Command Center
schema.sql (20 tables, 4 views) → benchmark.py (EB + BH FDR)      → dts_model.json (trees)    → /api/*               6 Workspace Screens
checks.sql (9 anti-leakage SQL)   days_to_sell.py (survival:aft)    dts_xgb.json (booster)      /pulse.json          In-browser AFT engine
arc_pulse.sqlite                  fni.py (Clustered GLM + Holm)     seed_validation.json        /dts_model.json      Zero-runtime-lock SPA
                                  contracts.py (Pydantic v2)
```

### Why the Architecture Stands Out
- **Zero Target or Build Coupling:** `pipeline/run_all.py` writes strictly to `artifacts/`. `api/main.py` serves `/pulse.json` and `/dts_model.json` straight from `artifacts/`, and `web/` builds cleanly as a single-file bundle (`web/dist/index.html`). In cloud deployment (`vercel.json`), FastAPI and Vite static assets scale independently while routing seamlessly under one origin.
- **Feedback Loop Closed via Append-Only UUID Ledger:** Every outreach call, card dispatch (`Send to T1`), or undo logs a UUID4 event (`feedback.jsonl`, `card_lifecycle.jsonl`). Next batch runs fold those outcomes via `common.fold_feedback()` so completed calls re-enter calibration and undo reverts cleanly.

---

## 2. Backend Layer: Data, Statistics & ML Modules

### 2.0 Relational Dataset & Anti-Leakage Discipline (`dataset final/`)
- **Scale:** 12 dealerships (6 Metro in Jaipur/Gurugram + 6 Tier-2/3 across Ajmer, Kota, Sikar, Alwar, Bhilwara, Jhunjhunu), `46,503` customers, `44,706` leads, `7,721` deals, `15,442` F&I offers, `17,031` repair orders, `7,349` service surveys, `6,744` used listings, and `39,144` weekly snapshots (`AS_OF = 2026-11-30`).
- **Realistic Noise Baked In:** `7.3%` missing lead response timestamps, ~45–55% survey non-response (`10–12%` capture at Store 12), and `8.5%` right-censored unsold cars.
- **9 SQL Anti-Leakage Checks (`checks.sql`):** Verified automatically inside `generate.py` and re-verified on every `run_all.py` batch run, ensuring zero future timestamps leak into training views (`service_outcome`, `lead_outcome`, `listing_outcome`, `fi_cohort`).

### 2.1 Service Churn & Win-Back (`pipeline/churn.py`)
- **Risk Model:** Out-of-time `XGBClassifier` (`AUC 0.711` vs `0.500` random) trained **strictly on untreated cycles (`offer_sent == 0`)** so historical voucher sends never bias baseline risk predictions, explained per customer with SHAP reasons (`why_at_risk`).
- **Causal Uplift (50/50 Pilot, N = 1,800):** Regularized T-learner + interaction logit producing continuous uplift scores (`Qini AUUC +0.46 vs 0.00 random`). Targeting the top-30% persuadables yields **+19.2 pts proven return lift** (`95% CI: +5.4 to +31.1 pts`).
- **Why We Stand Out:**
  - **Blanket vs Targeted Proof:** Standard CRMs blanket-send `₹604` vouchers to all `410/mo` due customers—wasting subsidies on loyal *Sure Things* and losing **`−₹1,45,592/month`**. Targeting only the `101` persuadables flips the economics to `+₹34,226/month` (`KM-decayed`).
  - **Honest CI Separation:** While behavioural lift (`+19.2 pts`) is holdout-proven, the monthly net `₹` `95% CI` (`−₹6,137 to ₹69,168`) still crosses zero, so UI badges split **`Lift proven`** (`Evergreen`) from **`₹ estimate`** (`Sage/Ivory`).
  - **No Ethical or Statistical Conflation:** Missing consent and open complaints (`180` suppressed) are separated *before* uplift segmentation, and *"Do not disturb"* (`upper 95% uplift CI < 0`) is separated from *"No measurable effect"*.

### 2.2 Cross-Store Benchmarking (`pipeline/benchmark.py`)
- **Peer-Controlled & De-Noised:** 10 KPIs across 12 stores (`119` valid store×KPI tests), comparing each Metro store only to Metro peers and Tier-2/3 stores to Tier-2/3 peers using **leave-one-out Empirical Bayes spread** subtracting binomial sampling variance (`SE²`) with domain-unit floors.
- **Benjamini–Hochberg FDR (`q < 0.05`):** Eliminates false alarms from multiple hypothesis testing (`6` real peer outliers vs `10` unadjusted flat flags and `~5.4` expected chance flags).
- **Why We Stand Out:**
  - **`Insufficient Data` Guard:** Small-sample cells like Store 12's low survey count are explicitly gated as `Insufficient data` (`Low n`) rather than mislabeled "healthy" or "outlier".
  - **Root-Cause Driver Tree:** For Store 4 (Sitapura, `47 min` callback vs `22 min` peers, `q < 0.001`), a lead-level logistic model controlling for day-of-week, daily volume, source, festive surges, and stockouts pins `₹1,44,816/mo` recovery directly to response speed and shows `71%` of the funnel gap sits in post-visit close rate alongside `12.3%` unlogged replies.

### 2.3 Used-Car Days-to-Sell Survival Pricing (`pipeline/days_to_sell.py`)
- **Right-Censored `XGBoost survival:aft` (`C-index 0.674`, uncensored `MAE 12.3d vs 14.1d` naive):** Trained on **day-0 initial snapshots** across both sold and unsold listings (eliminating reactive price-cut leakage).
- **Conditional Remaining Survival:** Computes $E[T - d \mid T > d, x]$ with `[P25, P75]` intervals (`48.2%` empirical coverage vs `50%` nominal target).
- **Monotonic Constraints & Exported Browser Inference:** Enforces strict domain monotonicity (more photos / interior shots / completeness never *increase* predicted sell time; higher price never *decreases* it) and exports all `240` trees to `dts_model.json` (`max export error 0.00023 days`), powering zero-latency client-side and `/api/dts/whatif` simulations clamped inside `observed_ranges`.
- **Unit Separation:** Separates today's **`₹3,84,467` one-time** lot drag (`100` flagged cars × `7.3` avg excess days × `₹482/day`) from ongoing monthly flow (`₹2,96,888/mo`).

### 2.4 F&I Conduct & Fairness Audit (`pipeline/fni.py`)
- **Two-Axis Verdict Matrix:** Pairs **Excess Attach** (deal-clustered Binomial GLM controlling for product, vehicle price, used vs new, financing, age, buyer history, and rural status across `14,766` offers) against **Conduct Signals** (`0.45` missing disclosures + `0.30` 30-day cancellations + `0.25` excess attach on a `0`-centered composite `z`-scale), plus **Holm–Bonferroni** fairness checks (`p_adj`) across buyer segments.
- **Why We Stand Out:**
  - `FA-01-2` (high volume, clean disclosures) is recognized as **`High performer: light check`** instead of being punished.
  - `FA-03-2` (high raw attach explained by buyer mix) is cleared instead of triggering a false alarm.
  - **`FA-08-2` (Store 8 — Kota):** Hidden in raw reports because cash/used-car mix drags baseline attach down, yet caught by the controlled GLM pushing add-ons onto first-time/rural buyers with elevated missing disclosures and cancellations (`Exposure: ₹34,290/mo`, never held out).

### 2.5 Contract, 20-Seed Validation & FastAPI (`contracts.py`, `validate_seeds.py`, `api/main.py`)
- **Pydantic v2 Schema:** Rejects missing fields, invalid proof tiers, or invalid unit kinds before `pulse.json` is written atomically.
- **20-Seed + Null Validation (`seed_validation.json`):** Zero false alarms under a pure null seed (`0/120` benchmark flags, `0/28` F&I conduct flags vs `5.4` expected unadjusted false flags).
- **Authenticated FastAPI (`api/main.py`):** Role/API-key guard (`X-Pulse-Role` / `ARC_PULSE_API_KEY`) on write endpoints (`/api/feedback`, `/api/cards/{id}/transition`, `/api/refresh`), locked non-blocking refresh worker with atomic `_state` swap, and `/tmp` fallback for read-only serverless deploys.

---

## 3. Frontend Layer: Slide-by-Slide Walkthrough (`web/src/`)

### Visual & Ergonomic Identity
- **Peony, Blush, Ivory, Sage & Evergreen System:** Ambient gradient (`#FAF9F7 -> #F4F3F1 -> #F1CFE1`), crisp porcelain white cards, **Evergreen (`#434D20`)** for operational authority and proven lift, **Sage (`#9FA881`)** for benchmarks and estimates, and **Peony (`#E9839D` / `#9E3451`)** for outliers and compliance exposure.
- **Typography:** **Playfair Display** for editorial headings and `lining-nums tabular-nums` KPIs, upright **Cormorant Garamond 600** for the `Chaturkon` wordmark and section kickers, and **Times New Roman / Tinos** for dense operational copy.
- **Three-Panel Command Shell (`App.jsx`):** Collapsible `248px / 72px` left sidebar grouped by `WORKSPACE`, `INTELLIGENCE`, and `ASSISTANCE` (every item routes cleanly with zero dead placeholders), sticky porcelain-glass Executive Header (search `⌘K`, period selector, role filter, live flag bell popover, profile/settings), `Preview in T1` phone modal, and mobile bottom navigation bar (`< 600px`).

### Slide 1 · Command Center (`views/Today.jsx` `#today`)
- **4 Executive Financial KPI Cards:** Win-back (`₹34,226/mo` — `Lift proven` + `₹ range crosses 0`), Store SLA Recovery (`₹1.7 L/mo` — `Estimate`), F&I Conduct Exposure (`₹34,290/mo` — `Exposure`), and Open Actions (`8 this week` + `100 overdue used cars`), paired with cohesive custom automotive SVG illustrations (`AutomotiveIllustrations.jsx`).
- **Signature Visual — Dealership Constellation (`DealershipConstellation.jsx`):**
  - 3 interactive modes across all 12 dealerships: **Network** (Metro inner orbit + Tier-2/3 outer orbit scaled by 3M enquiries and peer `z` rings), **Geographic** (actual Rajasthan + Gurugram coordinates with Jaipur Metro cluster fan and `Zoom Jaipur (5)` toggle), and **Performance** (`Lead Response` vs `Close Rate` scatter with Metro medians).
  - Hovering reveals a porcelain-glass summary tooltip; clicking selects the store everywhere.
- **Network at a Glance (`6 Vital Signs` Matrix):** Compact 12×6 matrix linking Lead SLA, Sales conversion, Late service, Service CSI (`Low n` explicit on Store 12), Overdue used cars (`dts.store_view`), and F&I conduct; clicking any cell highlights the store in Constellation + updates Store Briefing + opens an inline benchmark inspector.
- **Decision Center (`Prioritized weekly moves`):** Cleanly separates `Revenue & efficiency opportunities` from `Conduct & service risks (never held out)` with visual comparison bars, expandable `Inspect evidence` drawers, `Preview in T1`, and `Send to T1`.
- **Right Intelligence Panel (`IntelligencePanel.jsx`):** Sticky contextual analyst briefing that updates live when any dealership node or matrix cell is picked (`Store 04 — Sitapura` -> `47m vs 22m`, `q < 0.001`, driver breakdown, intervention, owner, T1 push) + embedded **Ask Chaturkon**.

### Slide 2 · Dealership Network & Service Operations (`views/Stores.jsx` `#stores`)
- **Job:** Separate true peer outliers from city-tier baseline differences.
- **Mechanics:** Toggle between **Fair view (peers)** (`6` real outliers) and **Flat view (group average)** (`10` raw flags misleading Tier-2/3 stores). Default 5 core KPIs + `Show all KPIs` (`10` total), explicit `Low n` hatched cells for Store 12 CSI, and sticky `DetailPanel` featuring driver tree steps, what-if recovery (`~4 more cars/mo`), and collapsed `HowWeKnow` 12-month trend chart.

### Slide 3 · Customer Intelligence (`views/Customers.jsx` `#customers`)
- **Job:** Operationalize causal churn targeting (`Call 25 customers this week`).
- **Mechanics:** 3 headline stats (`101 Persuadable`, `+19 pts Proven` lift `range +5 to +31`, `180 Suppressed`), slim uplift segment bar with tooltips, store-filtered 5-column call list capped at 5 rows (`Show all`) with `[Mark called]`, row-click `DetailPanel` separating `Why at risk` (SHAP) from `Why this offer helps` (pilot slice), and collapsed `HowWeKnow` with Qini uplift curve & Cox/KM curves.

### Slide 4 · Inventory Intelligence (`views/Cars.jsx` `#cars`)
- **Job:** Prioritize the `100` overdue used listings (`₹48,152/d` holding drag, `₹3.8 L one-time` excess cost) and simulate fixes.
- **Mechanics:** Master-detail workbench (`store` filter, sorted by excess cost), conditional remaining timeline bar with `P25–P75` interval, top SHAP delay levers (`>= 1d`), interactive sliders (`Price vs market`, `Photo count`, `Interior photos`, plus `Listing completeness` and `Photo quality` under `More levers`) running real exported `survival:aft` XGBoost trees in the browser with range-clamping warnings (`Outside historical data`), `[Reset]`, `[Apply best practice]`, and mobile full-screen sheet.

### Slide 5 · Finance & Insurance (`views/Fni.jsx` `#fni`)
- **Job:** Audit advisor conduct fairly without penalizing legitimate volume.
- **Mechanics:** Interactive 2×2 verdict matrix (`Excess attach z` × `Conduct signals`) that smoothly animates advisor positions when toggling **Fair view (mix-controlled)** vs **Raw view**, making hidden outlier **`FA-08-2` (Store 8)** and cleared **`FA-03-2`** visibly jump across quadrant boundaries, paired with segment-level actual-vs-expected breakdown and disclosure/cancel rates vs baseline.

### Slide 6 · Evidence Lab & Decision History (`views/Proof.jsx` `#proof`)
- **Job:** Executive audit trail answering *"How much is proven, and can we trust it?"*
- **Mechanics:** 4-row non-blended Value Ledger with CI whisker bars and expandable formulas, 3 compact Trust cards (`Models`, `Validation (20 seeds + null)`, `Data` snapshot & null rates), and collapsed `How we know` with SHA-256 dataset/git provenance, all `9` SQL anti-leakage check statuses, feedback outcomes, and card lifecycle counts.

---

## 4. Automated Verification Summary
- **Unit, Statistical & ASGI End-to-End Suite (`tests/test_arc_pulse.py`):**
  1. `test_holm_and_bh_fdr`: verifies Holm-Bonferroni & Benjamini-Hochberg adjustments.
  2. `test_feedback_uuid_fold_and_undo`: verifies UUID append-only folding and undo reversion.
  3. `test_conditional_remaining_days_and_exported_trees`: verifies `survival:aft` tree export accuracy (`< 0.01d`), empirical 50% PI coverage (`40%–60%`), and monotone directions.
  4. `test_pulse_json_reconciliations_and_holdout_scope`: validates Pydantic `PulseReport`, exact segment sum reconciliation, negative blanket offer economics, and rule that `benchmark` & `fni` cards are never held out.
  5. `test_e2e_fresh_seed_pipeline_and_asgi_http`: builds a fresh synthetic database from scratch, runs all 4 models, validates schema, exercises `/api/health`, `/api/trust`, `/api/benchmark`, `/api/ask`, `/api/dts/whatif`, and confirms `401` auth enforcement on `/api/refresh`.
