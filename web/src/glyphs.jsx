import React from "react";

const MODULE_CORNER = {
  churn: 0,
  customers: 0,
  benchmark: 1,
  stores: 1,
  dts: 2,
  cars: 2,
  fni: 3,
  fni_tab: 3,
  today: 0,
  proof: 1,
};

/**
 * Chaturkon four-corner architectural precision mark.
 * Active quadrant highlights in Muted Iris (#1F3A5F); warm center reticle in Terracotta (#B08455).
 */
export function ChatushkonLogo({ active = "today", size = 26 }) {
  const activeIdx = MODULE_CORNER[active] ?? 0;
  const cells = [
    { x: 2, y: 2 },
    { x: 14, y: 2 },
    { x: 2, y: 14 },
    { x: 14, y: 14 },
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="24.5" height="24.5" rx="5.5" fill="#FFFEFB" stroke="#E7E1D6" strokeWidth="1.2" />
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={c.x + 1}
          y={c.y + 1}
          width="8.2"
          height="8.2"
          rx="2"
          fill={idx === activeIdx ? "#1F3A5F" : "#E7ECF3"}
          stroke={idx === activeIdx ? "#152A47" : "#D6CEE4"}
          strokeWidth="0.8"
        />
      ))}
      <circle cx="13" cy="13" r="2.2" fill="#B08455" stroke="#FFFFFF" strokeWidth="1" />
    </svg>
  );
}

/** Custom Chaturkon Intelligence Engine emblem (replaces generic AI sparkles/icons). */
export function ChaturkonEngineMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#E7ECF3" stroke="#1F3A5F" strokeWidth="1.3" />
      <path d="M12 4.8V8.2M12 15.8V19.2M4.8 12H8.2M15.8 12H19.2" stroke="#1F3A5F" strokeWidth="1.4" strokeLinecap="round" />
      <polygon points="12,7.2 16.8,12 12,16.8 7.2,12" fill="#FFFEFB" stroke="#1C1B19" strokeWidth="1.3" />
      <circle cx="12" cy="12" r="2.1" fill="#B08455" />
    </svg>
  );
}

export function ModuleGlyph({ module = "churn", risk = false, size = 14 }) {
  const activeIdx = MODULE_CORNER[module] ?? 0;
  const fill = risk ? "#A3434F" : "#1F3A5F";
  const cells = [
    { x: 0.5, y: 0.5 },
    { x: 7.5, y: 0.5 },
    { x: 0.5, y: 7.5 },
    { x: 7.5, y: 7.5 },
  ];
  const titleMap = {
    churn: "Customer intelligence",
    benchmark: "Dealership network",
    dts: "Inventory intelligence",
    fni: "Finance & Insurance conduct",
  };
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-label={titleMap[module] || module} role="img">
      <title>{titleMap[module] || module}</title>
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={c.x}
          y={c.y}
          width={6}
          height={6}
          rx={1.5}
          fill={idx === activeIdx ? fill : "#E7E1D6"}
        />
      ))}
    </svg>
  );
}
