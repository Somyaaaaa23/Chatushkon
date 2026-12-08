# ARC Pulse

**Team SS (चतुष्कोण) · BIT Mesra · Tek Qubit, Theme 2: Data Analytics**

ARC Pulse sits read-only beside Tekion ARC (`AS_OF = 2026-11-30`). It separates real operational issues from customer-mix noise and small-sample luck, explains drivers in plain words, prices impact in Indian Rupees (`₹`) with explicit proof tiers, and sends next actions into T1 while logging outcomes back for retraining.

## Modules & 6-Tab UI

| Screen | Question Answered | Underlying Module & Model |
|---|---|---|
| **Today** | What should we do first this week? | Cross-module action ranking (`benchmark`, `churn`, `dts`, `fni`), separated into revenue impact and risk exposure with no blended grand total, plus T1 phone preview |
| **Stores** | Which store is truly off compared with stores like it, and why? | **2.2 Benchmarking:** 10 KPIs, leave-one-out Empirical Bayes peer spread, Benjamini-Hochberg FDR (`q < 0.05`), `Insufficient data` guard, fair vs flat view, driver tree |
| **Customers** | Who should we call this week? | **2.1 Churn & win-back:** Out-of-time XGBoost risk + SHAP reasons, 50/50 randomised pilot uplift (`+19 pts` proven lift, `₹` CI treated honestly as estimate), KM retention, compliance suppression outside uplift |
| **Used cars** | Which cars need attention today, and what fix takes the most days off? | **2.3 Used-car days-to-sell:** Monotonic `survival:aft` XGBoost conditional remaining days (`P25–P75`), per-car SHAP levers in days, live browser what-if from exported JSON trees (`dts_model.json`) |
| **F&I** | Which advisors need a conduct review? | **2.4 F&I conduct audit:** Deal-clustered Binomial GLM controlling for customer/deal mix (`z` excess attach) paired with conduct signals (missing disclosures + 30-day cancels) in a 2x2 verdict matrix |
| **Proof** | How much of this is proven, and can we trust it? | Value ledger (`Proven` / `Estimate` / `Exposure` with CI bars, no grand total), model baselines, 20-seed & null-mode validation, 9 SQL anti-leakage checks, run provenance |

Global **Ask Pulse** (`Cmd/Ctrl+K` or top-bar `Ask` button) routes the four core questions directly to their target screen and detail selection, and refuses off-script queries rather than guessing.

UI rules enforced in [web/src/styles.css](file:///Users/somyaupadhyay/Downloads/chatur/web/src/styles.css): one job per screen, strict above-the-fold budgets (max 3 headline numbers, 1 primary visual, 5 rows before `"Show all (N)"`), per-card `Evidence` drawer, and collapsed `How we know` methodology sections.

## Run locally

```bash
# 1. Python dependencies
pip install -r requirements.txt

# 2. (Optional) Regenerate synthetic Dataset C SQLite + CSVs + verify 9 SQL invariants
python "dataset final/generate.py"

# 3. Run the analytical batch → validates PulseReport contract & writes artifacts/
python pipeline/run_all.py

# 4. Build the React single-file UI (web/dist/index.html)
cd web && npm install && npm run build && cd ..

# 5. Serve API + built UI on http://127.0.0.1:8000
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

For frontend development with Vite HMR (proxies `/api`, `/pulse.json`, and `/dts_model.json` to port `8000`):

```bash
cd web && npm run dev
```

For multi-seed + null-dataset validation (outputs `artifacts/seed_validation.json`):

```bash
python pipeline/validate_seeds.py --seeds 20
```

Run the automated unit, contract, and ASGI API tests:

```bash
python -m unittest discover -s tests -v
```

Note on macOS headless/CI Python runs: if matplotlib cannot write its cache directory, prefix `MPLCONFIGDIR=/tmp/matplotlib`.

## Nightly checks & planted problems

`pipeline/run_all.py` finishes by verifying 9 ground-truth checks against `dataset final/` plus 9 read-only SQL anti-leakage checks from `dataset final/checks.sql`:

```text
PASS Store 4 lead-response SLA outlier (FDR < 0.05)
PASS Store 9 promise-time flag (FDR < 0.05)
PASS Store 12 small-sample CSI marked Insufficient Data (not peer-flagged)
PASS Store 10 top ageing exposure per car
PASS Conduct failure FA-03-1 flagged (Conduct review)
PASS Hidden conduct failure FA-08-2 caught & missed in raw view
PASS Clean high seller FA-01-2 NOT branded pusher (High performer)
PASS Mix-explained advisor FA-03-2 cleared
PASS Uplift top-30% targeting beats blanket pilot lift
```

Key planted scenarios:
- **Store 4 (Jaipur Sitapura):** ~100 min lead callback vs ~20 min metro peers, lowering appointments and close rate (~7.9% vs ~12.9%).
- **Store 9 (Sikar):** ~35% promise misses driving lower service CSI and customer churn.
- **Store 12:** Small-sample CSI flagged honestly as `insufficient_data` rather than misclassified as healthy or outlier.
- **Tier-2/3 peers:** Naturally lower close rates trigger false flags in a flat group view, but stay in line under peer-controlled EB + BH FDR.
- **Used cars & Store 10 (Alwar):** Low photo counts, missing interior shots, and ~15% overpriced inventory drive ageing exposure.
- **F&I conduct:** `FA-03-1` over-attaches across segments; `FA-08-2` hides in raw reports due to cash/used-car mix while pushing add-ons with poor disclosure; `FA-03-2` has high raw attach explained by customer mix; `FA-01-2` sells high cleanly and is recognised as `High performer`.

## Repository layout

```text
dataset final/            Synthetic Dataset C schema, checks.sql, SQLite DB, CSV exports, generate.py
pipeline/
  common.py               SQLite queries, ASSUMPTIONS (₹ costs), BH FDR, Holm, feedback UUID folding
  benchmark.py            2.2 Store peer benchmarking & driver tree
  churn.py                2.1 Service churn risk, uplift pilot, KM retention, call list
  days_to_sell.py         2.3 Monotonic survival:aft model + JSON tree exporter
  fni.py                  2.4 Two-axis F&I conduct GLM & advisor cards
  contracts.py            Pydantic v2 PulseReport output schema
  run_all.py              Batch runner writing validated artifacts/pulse.json
  validate_seeds.py       20-seed & null-dataset verification
artifacts/                Versioned batch outputs (pulse.json, dts_model.json, dts_xgb.json, seed_validation.json)
api/main.py               FastAPI server (read endpoints, live AFT what-if, Ask Pulse, auth-guarded writes)
web/
  src/App.jsx             6-tab shell, responsive mobile nav, Ask Pulse Cmd/Ctrl+K modal, T1 preview
  src/styles.css          Light-theme tokens, layout/component CSS, and 7 UI rules
  src/components/         PageHeader, StatStrip, ActionCard, DetailPanel, HowWeKnow, TierBadge, EmptyState
  src/views/              Today.jsx, Stores.jsx, Customers.jsx, Cars.jsx, Fni.jsx, Proof.jsx
  src/charts.jsx          LineChart, Dumbbell, Bar, SlopeStrip SVG charts
  src/glyphs.jsx          ChatushkonLogo, ModuleGlyph
  src/util.js             Currency/KPI formatters, browser AFT tree predictor, feedback helpers
tests/test_arc_pulse.py   Unit, statistical invariant, AFT monotonicity, contract, and ASGI E2E tests
vercel.json               Separated Vercel FastAPI + Vite static deployment routing
```

## API & deployment

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | `as_of` date, `run_id`, ground-truth check statuses |
| GET | `/api/summary` | Value ledger rows, ranked action cards, store metadata |
| GET | `/api/trust` | Row counts, null rates, 9 SQL anti-leakage checks, seed validation |
| GET | `/api/benchmark?view=peer\|flat` | Heatmap cells, peer/flat comparison, multiple-testing counts |
| GET | `/api/benchmark/root-cause/{store_id}` | Root-cause cards and explanations for a store |
| GET | `/api/churn`, `/api/churn/call-list` | Pilot lift, KM curves, persuadable call list (`limit`, `store_id`) |
| GET | `/api/dts`, `/api/dts/car/{vehicle_id}` | Flagged used inventory, holding drag, per-car SHAP breakdown |
| POST | `/api/dts/whatif` | Exact LogNormal AFT conditional remaining days simulation |
| GET | `/api/fni`, `/api/fni/advisor/{id}` | Controlled vs raw advisor matrix and conduct review cards |
| GET | `/api/ask?q=` | Routes the 4 canonical questions; returns suggestions on no match |
| POST | `/api/feedback` | Auth-guarded (`X-Pulse-Role` or `X-API-Key`) UUID outcome + undo event log |
| POST | `/api/cards/{card_id}/transition` | Auth-guarded action card lifecycle transition (`new` → `closed`) |
| POST | `/api/refresh`, GET `/api/refresh/status` | Auth-guarded background batch rerun and status |
| GET | `/pulse.json`, `/dts_model.json` | Direct artifact JSON routes served from `artifacts/` |

Interactive OpenAPI docs are available at `/docs`. [vercel.json](file:///Users/somyaupadhyay/Downloads/chatur/vercel.json) deploys `api/main.py` as the FastAPI backend (`app`) alongside `web/` (`vite build` → `dist/`) and rewrites `/api/*`, `/pulse.json`, and `/dts_model.json` to `app`.

## Honest limits

- All data is synthetic (`Dataset C`). Live ARC integration via read-only APC Open APIs would require dealership field mapping.
- Days-to-sell trains `survival:aft` on historical sold outcomes and snapshot policy features, evaluated against observed active inventory; car-level holdouts are needed to confirm causal ₹ lift.
- Only churn behavioural lift is proven in a randomised 50/50 holdout (`Lift: Proven · ₹: Estimate`, as 95% CI on monthly net `₹` still crosses zero). Benchmarking and used-car figures remain estimates, and F&I represents compliance exposure rather than profit.
- Economic constants (`ASSUMPTIONS`) live in [pipeline/common.py](file:///Users/somyaupadhyay/Downloads/chatur/pipeline/common.py); update them and re-run `pipeline/run_all.py`.
