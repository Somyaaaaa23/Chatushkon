import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChatushkonLogo, ChaturkonEngineMark, ModuleGlyph } from "./glyphs.jsx";
import { TierBadge } from "./components/index.js";
import { fmtMoneyUnit, inr, loadDone, makePredictor, saveDone, sendFeedback, transitionCard } from "./util.js";
import Today from "./views/Today.jsx";
import Stores from "./views/Stores.jsx";
import Customers from "./views/Customers.jsx";
import Cars from "./views/Cars.jsx";
import Fni from "./views/Fni.jsx";
import Proof from "./views/Proof.jsx";

const TABS = [
  { id: "today", label: "Command Center", mobileLabel: "Center" },
  { id: "stores", label: "Dealership Network", mobileLabel: "Network" },
  { id: "customers", label: "Customer Intelligence", mobileLabel: "Customers" },
  { id: "cars", label: "Inventory Intelligence", mobileLabel: "Inventory" },
  { id: "fni", label: "Finance & Insurance", mobileLabel: "F&I" },
  { id: "proof", label: "Evidence Lab", mobileLabel: "Evidence" },
];

const MOBILE_NAV_TABS = TABS.slice(0, 5);

const PERSONAS = [
  "All managers",
  "Sales manager",
  "Service manager",
  "Service advisor",
  "Used-car manager",
  "F&I compliance lead",
];

export const QUESTIONS = [
  { q: "Why is Store 4 below its peers?", view: "stores", store: 4, kpi: "lead_response_min", hint: "Dealership Network" },
  { q: "Who should we call this week?", view: "customers", hint: "Customer Intelligence" },
  { q: "Which cars need attention today?", view: "cars", hint: "Inventory Intelligence" },
  { q: "Which advisors need a review?", view: "fni", hint: "Finance & Insurance" },
];

function NavIcon({ name, size = 18 }) {
  const props = { width: size, height: size, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true" };
  switch (name) {
    case "today":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="6" height="6" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="11" y="3" width="6" height="6" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="3" y="11" width="6" height="6" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="11" y="11" width="6" height="6" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "stores":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="4.5" cy="5.5" r="1.6" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="15.5" cy="5.5" r="1.6" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="5" cy="15" r="1.6" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="15" cy="15" r="1.6" stroke="currentColor" strokeWidth="1.4" />
          <path d="M5.8 6.6L8.3 8.6M14.2 6.6L11.7 8.6M6.3 13.7L8.5 11.6M13.7 13.7L11.5 11.6" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "customers":
      return (
        <svg {...props}>
          <circle cx="10" cy="6.5" r="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 16.5C4.5 13.5 7 12 10 12C13 12 15.5 13.5 16 16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "cars":
      return (
        <svg {...props}>
          <path d="M3.5 12L5.2 6.8C5.5 5.8 6.3 5.2 7.3 5.2H12.7C13.7 5.2 14.5 5.8 14.8 6.8L16.5 12" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2.5" y="11.5" width="15" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="5.8" cy="13.8" r="0.9" fill="currentColor" />
          <circle cx="14.2" cy="13.8" r="0.9" fill="currentColor" />
        </svg>
      );
    case "fni":
      return (
        <svg {...props}>
          <path d="M10 2.5L16.5 5.3V10.4C16.5 14.1 13.8 16.7 10 17.8C6.2 16.7 3.5 14.1 3.5 10.4V5.3L10 2.5Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.5 10.2L9.3 12L12.8 8.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "service":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 6.5V10.2L12.6 11.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "radar":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.3" />
          <path d="M10 10L14.5 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "proof":
      return (
        <svg {...props}>
          <rect x="4" y="3" width="12" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 7.5H13M7 10.5H13M7 13.5H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "actions":
      return (
        <svg {...props}>
          <path d="M4 6H16M4 10H16M4 14H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="15" cy="14" r="2" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case "history":
      return (
        <svg {...props}>
          <path d="M4 10A6 6 0 1 0 6 5.6M4 4V6.8H6.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 7.2V10.2L12 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "ask":
      return (
        <svg {...props}>
          <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M13 13L16.5 16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 3.2V5M10 15V16.8M3.2 10H5M15 10H16.8M5.2 5.2L6.5 6.5M13.5 13.5L14.8 14.8M14.8 5.2L13.5 6.5M6.5 13.5L5.2 14.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

function routeQuery(q, data) {
  const s = q.toLowerCase().trim();
  if (!s) return null;
  const storeMatch = s.match(/store\s*(\d+)/);
  if (/\b(advisor|f&i|fni|disclosure|mis.?sell|conduct review)\b/.test(s)) {
    return { view: "fni", label: "Finance & Insurance" };
  }
  if (/\b(used cars?|ageing|aging|on the lot|days.to.sell|need attention today|overdue cars)\b/.test(s)) {
    return { view: "cars", label: "Inventory Intelligence" };
  }
  if (/\b(who should we call|call list|win.?back|churn|persuadable|service due|strongest evidence)\b/.test(s)) {
    return { view: "customers", label: "Customer Intelligence" };
  }
  if (storeMatch) {
    const sid = Number(storeMatch[1]);
    if (sid < 1 || sid > (data.stores?.length || 12)) return null;
    const rc = (data.benchmark?.root_causes || []).find((r) => r.store_id === sid);
    return { view: "stores", store: sid, kpi: rc?.kpi || "lead_response_min", label: "Dealership Network" };
  }
  if (/\b(why is|sitapura|peer|benchmark|promise miss|underperforming)\b/.test(s)) {
    const rc = (data.benchmark?.root_causes || []).find((r) => (/promise miss/.test(s) ? r.kpi === "promise_miss_rate" : r.store_id === 4));
    return { view: "stores", store: rc?.store_id || 4, kpi: rc?.kpi || "lead_response_min", label: "Dealership Network" };
  }
  if (/\b(value|roi|proof|trust|data quality|leakage|seed|baseline|evidence)\b/.test(s)) {
    return { view: "proof", label: "Evidence Lab" };
  }
  return null;
}

function parseInitialRoute() {
  const h = (location.hash || "").slice(1);
  if (h === "value" || h === "trust") return "proof";
  if (TABS.some((t) => t.id === h)) return h;
  return "today";
}

export default function App() {
  const initialView = useMemo(() => parseInitialRoute(), []);
  const [data, setData] = useState(null);
  const [model, setModel] = useState(null);
  const [err, setErr] = useState(null);
  const [view, setView] = useState(initialView);
  const [navKey, setNavKey] = useState(initialView);
  const [persona, setPersona] = useState("All managers");
  const [periodWindow, setPeriodWindow] = useState("3M trailing");
  const [focusStore, setFocusStore] = useState(4);
  const [focusKpi, setFocusKpi] = useState("lead_response_min");
  const [constellationStore, setConstellationStore] = useState(4);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [intelDrawerOpen, setIntelDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdNoMatch, setCmdNoMatch] = useState(false);
  const [cmdActiveIdx, setCmdActiveIdx] = useState(0);
  const [previewCard, setPreviewCard] = useState(null);
  const [done, setDone] = useState(loadDone);
  const [sentMeta, setSentMeta] = useState({});
  const [dismissed, setDismissed] = useState({});
  const [eventMap, setEventMap] = useState({});
  const [toast, setToast] = useState(null);
  const cmdInputRef = useRef(null);
  const askBtnRef = useRef(null);
  const wasCmdOpenRef = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [p, m] = await Promise.all([fetch("/pulse.json"), fetch("/dts_model.json")]);
        if (!p.ok || !m.ok) throw new Error("data files missing");
        setData(await p.json());
        setModel(await m.json());
      } catch (e) { setErr(String(e)); }
    })();

    const onHash = () => {
      const next = parseInitialRoute();
      setView(next);
      setNavKey(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        if (previewCard) setPreviewCard(null);
        else if (cmdOpen) setCmdOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (notifOpen) setNotifOpen(false);
        else if (intelDrawerOpen) setIntelDrawerOpen(false);
        else if (mobileRailOpen) setMobileRailOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cmdOpen, previewCard, settingsOpen, notifOpen, intelDrawerOpen, mobileRailOpen]);

  useEffect(() => {
    if (cmdOpen) {
      wasCmdOpenRef.current = true;
      setCmdQuery("");
      setCmdNoMatch(false);
      setCmdActiveIdx(0);
      setTimeout(() => cmdInputRef.current?.focus(), 20);
    } else if (wasCmdOpenRef.current) {
      wasCmdOpenRef.current = false;
      setCmdNoMatch(false);
      requestAnimationFrame(() => askBtnRef.current?.focus());
    }
  }, [cmdOpen]);

  const filteredQuestions = useMemo(() => {
    const q = cmdQuery.toLowerCase().trim();
    if (!q) return QUESTIONS;
    return QUESTIONS.filter(
      (item) => item.q.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
    );
  }, [cmdQuery]);

  const displayedQuestions = cmdNoMatch ? QUESTIONS : filteredQuestions;
  const predict = useMemo(() => (model ? makePredictor(model) : null), [model]);

  const go = (v, store, kpi, customNavKey) => {
    const targetView = v === "value" || v === "trust" ? "proof" : v;
    if (store) {
      setFocusStore(store);
      setConstellationStore(store);
    }
    if (kpi) setFocusKpi(kpi);
    setView(targetView);
    setNavKey(customNavKey || targetView);
    setCmdOpen(false);
    setMobileRailOpen(false);
    setNotifOpen(false);
    if (location.hash !== `#${targetView}`) history.replaceState(null, "", `#${targetView}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateSidebar = (item) => {
    setMobileRailOpen(false);
    if (item.key === "service_ops") {
      go("stores", 9, "promise_miss_rate", "service_ops");
      return;
    }
    if (item.key === "radar") {
      go("today", undefined, undefined, "radar");
      setTimeout(() => {
        document.getElementById("constellation-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return;
    }
    if (item.key === "action_center") {
      go("today", undefined, undefined, "action_center");
      setTimeout(() => {
        document.getElementById("decision-center")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return;
    }
    if (item.key === "history") {
      go("proof", undefined, undefined, "history");
      setTimeout(() => {
        const el = document.getElementById("proof-how-we-know");
        if (el) {
          el.open = true;
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 80);
      return;
    }
    if (item.key === "ask") {
      setCmdOpen(true);
      return;
    }
    if (item.key === "settings") {
      setSettingsOpen(true);
      fetch("/api/refresh/status").then((r) => (r.ok ? r.json() : null)).then(setRefreshStatus).catch(() => {});
      return;
    }
    go(item.view, item.store, item.kpi, item.key);
  };

  const markDone = async (id, outcome = "sent_to_t1") => {
    const wasDone = !!done[id];
    const next = { ...done, [id]: !wasDone };
    setDone(next);
    saveDone(next);
    if (wasDone) {
      setSentMeta((prev) => { const c = { ...prev }; delete c[id]; return c; });
      await sendFeedback(id, "undone", eventMap[id] || null);
      await transitionCard(id, "new");
      setToast("Reverted to open.");
    } else {
      const label = outcome === "done" ? "Marked done · just now" : "Sent to T1 · just now";
      setSentMeta((prev) => ({ ...prev, [id]: { outcome, label } }));
      const r = await sendFeedback(id, outcome);
      if (r.event_id) setEventMap((prev) => ({ ...prev, [id]: r.event_id }));
      await transitionCard(id, outcome === "done" ? "done" : "sent");
      setToast(outcome === "done" ? "Marked done." : "Sent to Tekion T1.");
    }
    setTimeout(() => setToast(null), 2600);
  };

  const markDismissed = async (id) => {
    const next = !dismissed[id];
    setDismissed((prev) => ({ ...prev, [id]: next }));
    await sendFeedback(id, next ? "not_useful" : "restored");
    setToast(next ? "Hidden from list." : "Restored to list.");
    setTimeout(() => setToast(null), 2400);
  };

  const selectQuestion = (item) => {
    setCmdOpen(false);
    go(item.view, item.store, item.kpi);
  };

  const handleInlineAsk = (queryText) => {
    const hit = routeQuery(queryText, data);
    if (!hit) return false;
    go(hit.view, hit.store, hit.kpi);
    return true;
  };

  const runAsk = () => {
    if (displayedQuestions.length > 0 && cmdActiveIdx >= 0 && cmdActiveIdx < displayedQuestions.length) {
      selectQuestion(displayedQuestions[cmdActiveIdx]);
      return;
    }
    const text = cmdQuery.trim();
    const hit = routeQuery(text, data);
    if (!hit) {
      setCmdNoMatch(true);
      setCmdActiveIdx(0);
      return;
    }
    setCmdNoMatch(false);
    setCmdOpen(false);
    go(hit.view, hit.store, hit.kpi);
  };

  const handleCmdKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      if (displayedQuestions.length === 0) return;
      e.preventDefault();
      setCmdActiveIdx((i) => (i + 1) % displayedQuestions.length);
    } else if (e.key === "ArrowUp") {
      if (displayedQuestions.length === 0) return;
      e.preventDefault();
      setCmdActiveIdx((i) => (i <= 0 ? displayedQuestions.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "button" && e.target.textContent === "Esc") return;
      e.preventDefault();
      runAsk();
    }
  };

  if (err) {
    return <p className="boot">Couldn&rsquo;t load artifacts ({err}). Run <code>.venv/bin/python pipeline/run_all.py</code>.</p>;
  }
  if (!data || !predict) {
    return <p className="boot">Chaturkon · loading latest validated batch…</p>;
  }

  const asOfLabel = new Date(`${data.meta.as_of}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const openFlags = (data.actions || []).filter((a) => !done[a.ref] && !dismissed[a.ref]);
  const currentTab = TABS.find((t) => t.id === view) || TABS[0];

  const NAV_GROUPS = [
    {
      label: "WORKSPACE",
      items: [
        { key: "today", label: "Command Center", icon: "today", view: "today" },
        { key: "stores", label: "Dealership Network", icon: "stores", view: "stores" },
        { key: "customers", label: "Customer Intelligence", icon: "customers", view: "customers" },
        { key: "cars", label: "Inventory Intelligence", icon: "cars", view: "cars" },
        { key: "fni", label: "Finance & Insurance", icon: "fni", view: "fni" },
        { key: "service_ops", label: "Service Operations", icon: "service", view: "stores", store: 9, kpi: "promise_miss_rate" },
      ],
    },
    {
      label: "INTELLIGENCE",
      items: [
        { key: "radar", label: "Opportunity Radar", icon: "radar", view: "today" },
        { key: "proof", label: "Evidence Lab", icon: "proof", view: "proof" },
        { key: "action_center", label: "Action Center", icon: "actions", view: "today" },
        { key: "history", label: "Decision History", icon: "history", view: "proof" },
      ],
    },
    {
      label: "ASSISTANCE",
      items: [
        { key: "ask", label: "Ask Chaturkon", icon: "ask" },
        { key: "settings", label: "Settings", icon: "settings" },
      ],
    },
  ];

  const sharedProps = {
    data,
    model,
    predict,
    go,
    persona,
    setPersona,
    focusStore,
    setFocusStore,
    focusKpi,
    setFocusKpi,
    constellationStore,
    setConstellationStore,
    intelDrawerOpen,
    setIntelDrawerOpen,
    onAskQuery: handleInlineAsk,
    onOpenPalette: () => setCmdOpen(true),
    done,
    markDone,
    sentMeta,
    dismissed,
    markDismissed,
    onPreviewT1: (card) => setPreviewCard(card),
  };

  const renderSidebarContent = (isMobileDrawer = false) => {
    const compact = sidebarCollapsed && !isMobileDrawer;
    return (
      <>
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="brand"
            onClick={() => go("today", undefined, undefined, "today")}
            title="Chaturkon Command Center"
          >
            <ChatushkonLogo active={view} size={26} />
            {!compact && (
              <span className="brand-stack">
                <span className="brand-name">Chaturkon</span>
                <span className="brand-tag">Intelligence OS</span>
              </span>
            )}
          </button>

          {!isMobileDrawer ? (
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
              title={compact ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                {compact ? (
                  <path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                )}
              </svg>
            </button>
          ) : (
            <button type="button" className="btn-sec sm" onClick={() => setMobileRailOpen(false)}>
              Close
            </button>
          )}
        </div>

        <nav className="sidebar-nav" aria-label="Primary workspace navigation">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.label} className="sidebar-group">
              {!compact && <div className="sidebar-group-label">{grp.label}</div>}
              {grp.items.map((item) => {
                const active = navKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`sidebar-item ${active ? "on" : ""}`}
                    onClick={() => navigateSidebar(item)}
                    aria-current={active ? "page" : undefined}
                    title={compact ? item.label : undefined}
                  >
                    <NavIcon name={item.icon} size={18} />
                    {!compact && <span className="sidebar-item-label">{item.label}</span>}
                    {!compact && item.key === "action_center" && openFlags.length > 0 && (
                      <span className="sidebar-count tnum">{openFlags.length}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {!compact && (
          <div className="sidebar-footer">
            <div className="sidebar-motto">Observe. Understand. Decide. Act.</div>
          </div>
        )}
      </>
    );
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? "is-collapsed" : ""}`}>
      {/* Persistent Left Sidebar (desktop & tablet rail) */}
      <aside className="left-sidebar" aria-label="Chaturkon sidebar">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile / Narrow Tablet Slide-Over Rail */}
      {mobileRailOpen && (
        <div className="cc-drawer-backdrop left" onClick={() => setMobileRailOpen(false)} role="dialog" aria-modal="true" aria-label="Navigation menu">
          <aside className="left-sidebar-drawer" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="workspace-frame">
        {/* Executive Header */}
        <header className="exec-header">
          <div className="exec-header-top">
            <div className="exec-title-block">
              <div className="exec-mobile-brand">
                <button
                  type="button"
                  className="btn-sec sm"
                  onClick={() => setMobileRailOpen(true)}
                  aria-label="Open navigation menu"
                >
                  Menu
                </button>
                <span className="exec-kicker">{currentTab.label}</span>
              </div>

              {view === "today" ? (
                <>
                  <h1 className="exec-main-title">Your network. One intelligent view.</h1>
                  <p className="exec-subtitle">
                    {data.stores.length} dealerships · Rajasthan &amp; NCR · As of {asOfLabel}
                  </p>
                </>
              ) : (
                <p className="exec-subtitle">
                  {data.stores.length} dealerships · As of {asOfLabel}
                </p>
              )}
            </div>

            <div className="exec-controls">
              <button
                ref={askBtnRef}
                type="button"
                className="ask-trigger"
                onClick={() => setCmdOpen(true)}
                aria-label="Ask Chaturkon command palette"
              >
                <NavIcon name="ask" size={15} />
                <span>Ask Chaturkon</span>
                <span className="ask-shortcut" aria-hidden="true">⌘K</span>
              </button>

              <label className="exec-control-pill">
                <span className="cap">Period</span>
                <select
                  aria-label="Reporting period"
                  className="exec-select"
                  value={periodWindow}
                  onChange={(e) => setPeriodWindow(e.target.value)}
                >
                  <option value="3M trailing">3M trailing ({asOfLabel})</option>
                  <option value="Pilot window">May–Sep pilot window</option>
                </select>
              </label>

              <label className="exec-control-pill">
                <span className="cap">Role</span>
                <select
                  aria-label="Filter by role"
                  className="exec-select"
                  value={persona}
                  onChange={(e) => setPersona(e.target.value)}
                >
                  {PERSONAS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>

              <div style={{ position: "relative" }}>
                <button
                  type="button"
                  className="exec-icon-btn"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={`Active operational alerts (${openFlags.length})`}
                  title="Operational alerts"
                >
                  <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M10 3.2C7.4 3.2 5.5 5.1 5.5 7.7V11.4L4 13.5H16L14.5 11.4V7.7C14.5 5.1 12.6 3.2 10 3.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                    <path d="M8.3 15.2C8.7 16.1 9.3 16.6 10 16.6C10.7 16.6 11.3 16.1 11.7 15.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  {openFlags.length > 0 && <span className="exec-notif-dot tnum">{openFlags.length}</span>}
                </button>

                {notifOpen && (
                  <div className="exec-popover" role="region" aria-label="Operational notifications">
                    <div className="exec-popover-head">
                      <strong>Active Flags ({openFlags.length})</strong>
                      <button type="button" className="btn-txt" style={{ minHeight: 28, fontSize: 13 }} onClick={() => setNotifOpen(false)}>Close</button>
                    </div>
                    <div className="exec-popover-list">
                      {openFlags.slice(0, 4).map((a) => (
                        <button
                          key={a.ref}
                          type="button"
                          className="exec-popover-item"
                          onClick={() => {
                            setNotifOpen(false);
                            if (a.module === "benchmark") go("stores", Number(a.ref.split("-").pop()) || 4);
                            else if (a.module === "churn") go("customers");
                            else if (a.module === "dts") go("cars");
                            else go("fni");
                          }}
                        >
                          <span className="exec-popover-title">{a.title}</span>
                          <span className="cap">{a.persona}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {view === "today" && (
                <button
                  type="button"
                  className="btn-sec sm intel-drawer-trigger"
                  onClick={() => setIntelDrawerOpen(true)}
                >
                  <ChaturkonEngineMark size={16} />
                  <span>Intelligence</span>
                </button>
              )}

              <button
                type="button"
                className="exec-profile-pill"
                onClick={() => setSettingsOpen(true)}
                title="Role & batch settings"
              >
                <span className="exec-avatar">GM</span>
                <span className="exec-profile-text">
                  <strong>{persona === "All managers" ? "Group Desk" : persona}</strong>
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="workspace-main">
          {view === "today" && <Today {...sharedProps} periodWindow={periodWindow} />}
          {view === "stores" && <Stores {...sharedProps} />}
          {view === "customers" && <Customers {...sharedProps} />}
          {view === "cars" && <Cars {...sharedProps} />}
          {view === "fni" && <Fni {...sharedProps} />}
          {view === "proof" && <Proof {...sharedProps} />}
        </main>
      </div>

      {/* Fixed bottom navigation on mobile (< 600px) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {MOBILE_NAV_TABS.map((t) => {
          const active = view === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`mobile-nav-btn ${active ? "on" : ""}`}
              onClick={() => go(t.id)}
              aria-current={active ? "page" : undefined}
            >
              <NavIcon name={t.id} size={18} />
              <span>{t.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Ask Chaturkon Command Palette Modal (Cmd/Ctrl+K) */}
      {cmdOpen && (
        <div
          className="modal-backdrop cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Ask Chaturkon"
          onClick={() => setCmdOpen(false)}
        >
          <div className="cmd-dialog" onClick={(e) => e.stopPropagation()} onKeyDown={handleCmdKeyDown}>
            <form
              className="cmd-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                runAsk();
              }}
            >
              <ChaturkonEngineMark size={20} />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                aria-activedescendant={
                  displayedQuestions[cmdActiveIdx] ? `cmd-opt-${cmdActiveIdx}` : undefined
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setCmdQuery(val);
                  setCmdNoMatch(false);
                  const q = val.toLowerCase().trim();
                  const nextLen = q
                    ? QUESTIONS.filter((it) => it.q.toLowerCase().includes(q) || it.hint.toLowerCase().includes(q)).length
                    : QUESTIONS.length;
                  setCmdActiveIdx(nextLen > 0 ? 0 : -1);
                }}
                placeholder="Ask one of the 4 verified Chaturkon questions…"
              />
              <button type="submit" className="btn-pri">Go</button>
              <button type="button" className="btn-sec sm" onClick={() => setCmdOpen(false)}>Esc</button>
            </form>

            <div className="cmd-body">
              {cmdNoMatch && (
                <div className="callout-quiet" role="status">
                  I can answer these four verified operational questions
                </div>
              )}

              <div className="cmd-label">
                {cmdNoMatch || !cmdQuery.trim()
                  ? "Suggested questions"
                  : displayedQuestions.length > 0
                    ? "Matching questions"
                    : "Press Enter to route query"}
              </div>

              <div className="cmd-list" role="listbox" aria-label="Suggested questions">
                {displayedQuestions.map((item, idx) => {
                  const isActive = idx === cmdActiveIdx;
                  return (
                    <button
                      key={item.q}
                      id={`cmd-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`cmd-item ${isActive ? "is-active" : ""}`}
                      onMouseEnter={() => setCmdActiveIdx(idx)}
                      onClick={() => selectQuestion(item)}
                    >
                      <span>{item.q}</span>
                      <span>{item.hint} →</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settings & Batch Provenance Modal */}
      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Chaturkon Settings" onClick={() => setSettingsOpen(false)}>
          <div className="t1-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="cap">CHATURKON SETTINGS</div>
                <h2 className="h-card" style={{ margin: 0 }}>Role, provenance &amp; auth</h2>
              </div>
              <button type="button" className="btn-sec sm" onClick={() => setSettingsOpen(false)}>Close</button>
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              <label style={{ display: "grid", gap: 6 }}>
                <span className="cap">Active Manager Perspective</span>
                <select className="persona-select" value={persona} onChange={(e) => setPersona(e.target.value)}>
                  {PERSONAS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <div className="callout-quiet">
                <strong>Batch provenance:</strong> Run {data.meta.run_id?.slice(0, 8)} · As of {asOfLabel} · Dataset {data.meta.dataset_sha256?.slice(0, 12)}
              </div>
              <div style={{ fontSize: 14, color: "var(--ink-2)" }}>
                {data.meta.auth_disclosure}
                {refreshStatus?.last_finished_at && ` Last API refresh: ${refreshStatus.last_finished_at}.`}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <button type="button" className="btn-txt" onClick={() => { setSettingsOpen(false); go("proof"); }}>
                  Open Evidence Lab →
                </button>
                <button type="button" className="btn-pri sm" onClick={() => setSettingsOpen(false)}>Done</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* T1 Phone Preview Modal */}
      {previewCard && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Preview in Tekion T1"
          onClick={() => setPreviewCard(null)}
        >
          <div className="t1-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="cap">Tekion T1 preview</div>
                <h2 className="h-card" style={{ margin: 0 }}>Action #{previewCard.rank || 1}</h2>
              </div>
              <button type="button" className="btn-sec sm" onClick={() => setPreviewCard(null)}>
                Close
              </button>
            </div>

            <div className="phone-frame">
              <div className="phone-top">
                <span>Tekion T1 · {previewCard.persona || "Manager"}</span>
                <span>Just now</span>
              </div>
              <div className="phone-card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <ModuleGlyph module={previewCard.module || "benchmark"} risk={previewCard.risk} size={14} />
                    <span className="cap" style={{ fontWeight: 600 }}>
                      {(previewCard.module || "action").toUpperCase()}
                    </span>
                  </div>
                  <TierBadge tier={previewCard.risk ? "Exposure" : previewCard.proof_tier || "Estimate"} />
                </div>
                <h3 className="h-card" style={{ margin: 0 }}>{previewCard.title || previewCard.short}</h3>
                {previewCard.why && (
                  <p style={{ margin: 0, fontSize: 15, color: "var(--ink-2)" }}>{previewCard.why}</p>
                )}
                {(previewCard.rupees || previewCard.rupee_gap_per_month) && (
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)" }}>
                    Impact: {fmtMoneyUnit(previewCard.rupees ?? previewCard.rupee_gap_per_month, previewCard.rupee_unit || "/mo")}
                  </div>
                )}
                <div className="act-box" style={{ marginBottom: 0 }}>
                  <strong>Next move:</strong>
                  <span>{previewCard.text || previewCard.action}</span>
                </div>
                <button
                  type="button"
                  className="btn-pri"
                  style={{ width: "100%" }}
                  onClick={() => {
                    const id = previewCard.ref || previewCard.id;
                    if (id) markDone(id, "sent_to_t1");
                    setPreviewCard(null);
                  }}
                >
                  {done[previewCard.ref || previewCard.id] ? "Sent · Undo" : "Send to T1"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" aria-live="polite" className="cc-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
