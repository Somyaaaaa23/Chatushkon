import React from "react";

export default function HowWeKnow({ id, title = "How we know", defaultOpen = false, children }) {
  return (
    <details id={id} className="how-we-know" open={defaultOpen}>
      <summary>
        <span>{title}</span>
        <svg className="how-chevron" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M4.5 6.75L9 11.25L13.5 6.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="how-we-know-body">{children}</div>
    </details>
  );
}
