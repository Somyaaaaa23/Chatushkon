import React from "react";

/**
 * Cohesive miniature automotive sticker-like SVG illustrations
 * Palette: muted lavender (#E7ECF3 / #1F3A5F), dusty terracotta (#F3EADF / #B08455),
 * soft citron (#D8CDA4), porcelain white (#FFFFFF / #F8F5EF), charcoal outlines (#1C1B19).
 */

export function CarKeyServiceTagIllustration({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="10" fill="#F2EEE6" stroke="#E7E1D6" strokeWidth="1.2" />
      {/* Service tag */}
      <g transform="rotate(-10 28 24)">
        <rect x="21" y="13" width="16" height="22" rx="3.5" fill="#FFFFFF" stroke="#1C1B19" strokeWidth="1.4" />
        <circle cx="29" cy="17.5" r="1.6" fill="#B08455" stroke="#1C1B19" strokeWidth="1.1" />
        <line x1="24.5" y1="23" x2="33.5" y2="23" stroke="#1F3A5F" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="24.5" y1="27" x2="31.5" y2="27" stroke="#948E83" strokeWidth="1.3" strokeLinecap="round" />
        <rect x="24.5" y="30" width="9" height="2.4" rx="1.2" fill="#D8CDA4" />
      </g>
      {/* Key ring + fob */}
      <circle cx="17.5" cy="17.5" r="4.5" fill="#E7ECF3" stroke="#1C1B19" strokeWidth="1.4" />
      <rect x="12" y="21" width="11" height="14" rx="3.5" fill="#E7ECF3" stroke="#1C1B19" strokeWidth="1.4" />
      <circle cx="17.5" cy="25.5" r="1.5" fill="#1F3A5F" />
      <path d="M15.5 30H19.5" stroke="#1C1B19" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function ServiceAppointmentCardIllustration({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="10" fill="#F2EEE6" stroke="#E7E1D6" strokeWidth="1.2" />
      {/* Appointment card */}
      <rect x="9.5" y="12.5" width="23" height="23" rx="3.5" fill="#FFFFFF" stroke="#1C1B19" strokeWidth="1.4" />
      <path d="M9.5 18.5H32.5" stroke="#1C1B19" strokeWidth="1.3" />
      <rect x="10.2" y="13.2" width="21.6" height="4.8" rx="2.5" fill="#E7ECF3" />
      <path d="M15 10.5V14.5M27 10.5V14.5" stroke="#1C1B19" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="13.5" y1="23.5" x2="25" y2="23.5" stroke="#1F3A5F" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="13.5" y1="27.5" x2="22" y2="27.5" stroke="#948E83" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="13.5" y1="31.2" x2="19.5" y2="31.2" stroke="#B08455" strokeWidth="1.4" strokeLinecap="round" />
      {/* Precision stopwatch dial */}
      <circle cx="33.5" cy="30.5" r="7.5" fill="#F3EADF" stroke="#1C1B19" strokeWidth="1.4" />
      <path d="M33.5 26.5V30.5L36.2 32" stroke="#1C1B19" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 21.8H35" stroke="#1C1B19" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function InspectionDocumentIllustration({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="10" fill="#F2EEE6" stroke="#E7E1D6" strokeWidth="1.2" />
      {/* Clipboard / inspection sheet */}
      <rect x="12" y="11" width="22" height="26" rx="3.5" fill="#FFFFFF" stroke="#1C1B19" strokeWidth="1.4" />
      <rect x="18" y="9" width="10" height="4.5" rx="2" fill="#E7ECF3" stroke="#1C1B19" strokeWidth="1.3" />
      <rect x="16" y="17.5" width="4" height="4" rx="1" fill="#D8CDA4" stroke="#1C1B19" strokeWidth="1.1" />
      <line x1="22.5" y1="19.5" x2="30" y2="19.5" stroke="#1C1B19" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="16" y="24" width="4" height="4" rx="1" fill="#F3EADF" stroke="#1C1B19" strokeWidth="1.1" />
      <line x1="22.5" y1="26" x2="29" y2="26" stroke="#948E83" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="16" y1="31.5" x2="24" y2="31.5" stroke="#948E83" strokeWidth="1.3" strokeLinecap="round" />
      {/* Compliance seal */}
      <circle cx="33.5" cy="32.5" r="6" fill="#F3EADF" stroke="#A3434F" strokeWidth="1.4" />
      <path d="M33.5 29.8V32.8M33.5 34.8H33.52" stroke="#A3434F" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DealershipCanopyIllustration({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="10" fill="#F2EEE6" stroke="#E7E1D6" strokeWidth="1.2" />
      {/* Architectural showroom canopy */}
      <path d="M9 20.5L13 13.5H35L39 20.5H9Z" fill="#E7ECF3" stroke="#1C1B19" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="11.5" y="20.5" width="25" height="14.5" fill="#FFFFFF" stroke="#1C1B19" strokeWidth="1.4" />
      <line x1="20" y1="20.5" x2="20" y2="35" stroke="#E7E1D6" strokeWidth="1.2" />
      <line x1="28" y1="20.5" x2="28" y2="35" stroke="#E7E1D6" strokeWidth="1.2" />
      {/* Sleek showroom car silhouette */}
      <path d="M16 32.5H32L30.5 28.5H18.5L16 32.5Z" fill="#F3EADF" stroke="#1C1B19" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="19" cy="33" r="1.7" fill="#1C1B19" />
      <circle cx="29" cy="33" r="1.7" fill="#1C1B19" />
      <rect x="20" y="15.8" width="8" height="2.4" rx="1.2" fill="#D8CDA4" stroke="#1C1B19" strokeWidth="0.9" />
    </svg>
  );
}

/** Architectural editorial illustration for the bottom of the left navigation rail. */
export function ServiceBaySidebarIllustration() {
  return (
    <svg viewBox="0 0 184 92" fill="none" className="sidebar-art-svg" aria-hidden="true">
      <rect x="1" y="1" width="182" height="90" rx="8" fill="#FFFEFB" stroke="#E7E1D6" strokeWidth="1" />
      {/* Technical drafting grid hairlines */}
      <line x1="12" y1="74" x2="172" y2="74" stroke="#E7E1D6" strokeWidth="1" />
      <line x1="24" y1="16" x2="24" y2="74" stroke="#EFEAE1" strokeWidth="1" strokeDasharray="2 3" />
      <line x1="160" y1="16" x2="160" y2="74" stroke="#EFEAE1" strokeWidth="1" strokeDasharray="2 3" />
      {/* Dealership precision arch / service gantry */}
      <path d="M26 74V34L44 22H140L158 34V74" stroke="#1C1B19" strokeWidth="1.3" strokeLinejoin="round" />
      <rect x="44" y="22" width="96" height="8" fill="#E7ECF3" stroke="#1C1B19" strokeWidth="1.2" />
      <rect x="48" y="34" width="38" height="40" fill="#F8F5EF" stroke="#E7E1D6" strokeWidth="1.1" />
      <rect x="98" y="34" width="38" height="40" fill="#F8F5EF" stroke="#E7E1D6" strokeWidth="1.1" />
      {/* Precision lift car silhouette inside Bay 1 */}
      <path d="M53 62H81L77.5 55.5H59.5L53 62Z" fill="#F3EADF" stroke="#1C1B19" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="58.5" cy="63" r="2.2" fill="#1C1B19" />
      <circle cx="75.5" cy="63" r="2.2" fill="#1C1B19" />
      <line x1="52" y1="67.5" x2="82" y2="67.5" stroke="#1F3A5F" strokeWidth="1.5" strokeLinecap="round" />
      {/* Diagnostic calibration node in Bay 2 */}
      <circle cx="117" cy="54" r="9.5" fill="#FFFEFB" stroke="#1F3A5F" strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx="117" cy="54" r="3.5" fill="#D8CDA4" stroke="#1C1B19" strokeWidth="1.1" />
      <path d="M81 55L107.5 54" stroke="#B08455" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
    </svg>
  );
}
