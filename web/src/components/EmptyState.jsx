import React from "react";

export default function EmptyState({ title = "Nothing to show", description, action }) {
  return (
    <div className="empty-state" role="status">
      <h3 className="h-card" style={{ margin: 0 }}>{title}</h3>
      {description && <p className="page-subtitle" style={{ textAlign: "center" }}>{description}</p>}
      {action ? <div style={{ marginTop: 8 }}>{action}</div> : null}
    </div>
  );
}
