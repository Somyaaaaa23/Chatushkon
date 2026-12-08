# Chaturkon

**Team SS (चतुष्कोण) · BIT Mesra · Tek Qubit, Theme 2: Data Analytics**  
*Observe. Understand. Decide. Act.*

Chaturkon sits read-only beside Tekion ARC (`AS_OF = 2026-11-30`) across a 12-store dealership group in Rajasthan & NCR. It separates operational failures from customer-mix noise and small-sample luck, explains drivers in plain language, prices impact in Indian Rupees (`₹`) with explicit evidence tiers, deploys next actions into Tekion T1, and folds logged outcomes back into future batches.

For a full engineer-to-executive walkthrough of every layer from SQLite data generation to every frontend screen and why the design stands out, read [CHATURKON_EXPLAINED.md](file:///Users/somyaupadhyay/Downloads/chatur/CHATURKON_EXPLAINED.md).

## Screens & Analytical Modules

| Workspace Route | Question Answered | Underlying Module & Model |
|---|---|---|
| **Command Center** (`#today`) | Your network. One intelligent view. | 4 executive KPI cards (never blended into a fake grand total), interactive 12-store **Dealership Constellation** (`Network` / `Geographic` / `Performance`), 12×6 **Network at a glance** matrix, **Decision center** cards, and right-side **Store briefing** & **Ask Chaturkon** panel |
| **Dealership Network** (`#stores`) / **Service Operations** | Which store is truly off compared with stores like it, and why? | **2.2 Benchmarking:** 10 KPIs, leave-one-out Empirical Bayes peer spread, Benjamini–Hochberg FDR (`q < 0.05` across 119 tested cells), `Insufficient data` protection (Store 12 CSI), fair vs flat view, and close-rate driver tree |
| **Customer Intelligence** (`#customers`) | Who should we call this week? | **2.1 Churn & win-back:** Untreated-cycle `XGBClassifier` (`AUC 0.711`) + SHAP reasons, 50/50 randomised pilot T-learner (`+19.2 pts` top-30% lift `Proven`, `Qini +0.46`, `₹` CI honestly marked `Estimate`), KM retention, compliance suppression kept outside uplift |
| **Inventory Intelligence** (`#cars`) | Which cars need attention today, and what fix takes the most days off? | **2.3 Used-car days-to-sell:** Monotonic `XGBoost survival:aft` (`C-index 0.674`, uncensored `MAE 12.3d vs 14.1d`, `48.2%` empirical `P25–P75` coverage), conditional remaining days given `days_on_lot`, live browser AFT tree what-if (`dts_model.json`) |
| **Finance & Insurance** (`#fni`) | Which advisors need a conduct review? | **2.4 F&I conduct audit:** Deal-clustered Binomial GLM across 14,766 eligible offers paired with conduct signals (missing disclosures + 30-day cancels) in a 2×2 verdict matrix separating high sellers (`FA-01-2`) and mix-explained advisors (`FA-03-2`) from conduct failures (`FA-03-1`, hidden `FA-08-2`) |
| **Evidence Lab** (`#proof`) / **Decision History** | How much of this is proven, and can we trust it? | Value ledger (`Lift proven` / `Estimate` / `Exposure` with CI range bars, no grand total), model baselines, 20-seed & null-mode validation (`0/120` bench & `0/28` F&I null false flags), 9 SQL anti-leakage checks, run provenance, and card lifecycle log |

Global **Ask Chaturkon** (`Cmd/Ctrl+K` or top-bar shortcut) routes the four verified operational questions to their matching screen and store focus and refuses off-script queries rather than guessing.

## Design Identity: Peony, Blush, Ivory, Sage & Evergreen

- **Palette:** Daylight Ivory-to-Blush directional backdrop (`#FAF9F7 -> #F4F3F1 -> #F1CFE1`), crisp porcelain `#FFFFFF` surfaces, **Evergreen** (`#434D20`) primary interactive authority, **Sage** (`#9FA881`) analytical baselines, and **Peony** (`#E9839D` fills / `#9E3451` high-contrast ink) for conduct exposure and statistical outliers.
- **Typography:** Editorial trio pairing **Playfair Display** (headlines & `lining-nums tabular-nums` figures), **Cormorant Garamond** (upright SemiBold 600 for the `Chaturkon` wordmark and section kickers), and **Times New Roman / Tinos** for reading clarity.
- **Layout & Craft:** Collapsible 3-panel workspace (`248px` left sidebar / `72px` collapsed, central analytical stage, sticky `340px` right briefing panel), custom miniature automotive SVG illustrations, responsive drawer/bottom-nav layout down to `390px`, and `prefers-reduced-motion` support.

## Run Locally

Paste directly into macOS `zsh` (or bash) from `/Users/somyaupadhyay/Downloads/chatur`:

```bash
.venv/bin/python "dataset final/generate.py" --no-csv && \
MPLCONFIGDIR=/tmp/matplotlib .venv/bin/python pipeline/run_all.py && \
MPLCONFIGDIR=/tmp/matplotlib .venv/bin/python -m unittest discover -s tests -v && \
npm --prefix web run build && \
.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8001
```

Then open `http://127.0.0.1:8001` (OpenAPI docs at `http://127.0.0.1:8001/docs`).  
Optional frontend HMR dev mode (copies `artifacts/*.json` to `web/public/` and proxies `/api` to `localhost:8000`): `npm --prefix web run dev`.  
Optional 20-seed + null-dataset verification (`artifacts/seed_validation.json`):

```bash
MPLCONFIGDIR=/tmp/matplotlib .venv/bin/python pipeline/validate_seeds.py --seeds 20
```

## Nightly Ground-Truth Self-Checks

`pipeline/run_all.py` validates output against `PulseReport` ([pipeline/contracts.py](file:///Users/somyaupadhyay/Downloads/chatur/pipeline/contracts.py)), runs 9 SQL invariants from `dataset final/checks.sql`, and grades 9 domain checks:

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

## Repository Layout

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
api/main.py               FastAPI server (read endpoints, live AFT what-if, Ask Chaturkon, auth-guarded writes)
web/
  index.html              Fonts (Cormorant Garamond, Playfair Display, Tinos) & boot mount
  src/App.jsx             3-panel shell, collapsible sidebar, executive header, Ask Chaturkon, T1 preview
  src/styles.css          Peony/Blush/Ivory/Sage/Evergreen tokens, layout & editorial styles
  src/components/         DealershipConstellation, IntelligencePanel, AutomotiveIllustrations, ActionCard, etc.
  src/views/              Today.jsx, Stores.jsx, Customers.jsx, Cars.jsx, Fni.jsx, Proof.jsx
  src/charts.jsx          LineChart, Dumbbell, Bar, SlopeStrip SVG charts
  src/glyphs.jsx          ChatushkonLogo, ChaturkonEngineMark, ModuleGlyph
  src/util.js             Currency/KPI formatters, browser AFT tree predictor, feedback helpers
tests/test_arc_pulse.py   Unit, statistical invariant, AFT monotonicity, contract, and ASGI E2E tests
vercel.json               Separated Vercel FastAPI + Vite static deployment routing
CHATURKON_EXPLAINED.md    Complete engineer walkthrough: backend -> ML -> API -> every UI slide
```

## API & Deployment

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

## Honest Limits

- All data is synthetic (`Dataset C`). Live ARC deployment requires field mapping via read-only APC Open APIs.
- Used-car survival trains on initial day-0 snapshots; causal rupee lift requires a car-level randomized holdout.
- Only churn behavioral lift (`+19.2 pts`) is holdout-proven; monthly net `₹` CI still crosses zero and is tagged as an estimate. Benchmarking figures are observational estimates, and F&I represents compliance exposure rather than incremental profit.
- Economic constants (`ASSUMPTIONS`) live in [pipeline/common.py](file:///Users/somyaupadhyay/Downloads/chatur/pipeline/common.py); update them and re-run `pipeline/run_all.py`.
