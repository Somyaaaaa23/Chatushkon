import React, { useEffect } from "react";

/**
 * Right-side panel on desktop (>= 1024px), bottom sheet on mobile (< 1024px).
 */
export default function DetailPanel({ open = true, desktopOpen, onClose, title, subtitle, children }) {
  const showDesktop = desktopOpen ?? open;
  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open && !showDesktop) return null;

  const inner = (isMobile) => (
    <div>
      {(title || (isMobile && onClose)) && (
        <div className="modal-head" style={{ marginBottom: 8, alignItems: "flex-start" }}>
          <div>
            {title && <h2 className="h-sec" style={{ margin: "0 0 4px" }}>{title}</h2>}
            {subtitle && <div className="cap tnum" style={{ fontSize: 15 }}>{subtitle}</div>}
          </div>
          {isMobile && onClose && (
            <button type="button" className="btn-sec sm" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      )}
      {children}
    </div>
  );

  return (
    <>
      {showDesktop && (
        <aside className="detail-panel-desktop" aria-label={title || "Store details"}>
          {inner(false)}
        </aside>
      )}

      {open && (
        <div
          className="detail-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={title || "Store details"}
          onClick={() => onClose && onClose()}
        >
          <div className="detail-sheet" onClick={(e) => e.stopPropagation()}>
            {inner(true)}
          </div>
        </div>
      )}
    </>
  );
}
