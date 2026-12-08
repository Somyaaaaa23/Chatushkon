import React from "react";

export default function PageHeader({ title, subtitle, right }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {right ? <div>{right}</div> : null}
    </header>
  );
}
