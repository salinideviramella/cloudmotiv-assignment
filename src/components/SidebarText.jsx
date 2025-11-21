import React from 'react';

/*
  Renders the analysis text and clickable references [1], [2], [3].
  Clicking a reference calls onReferenceClick(refId) where refId is a string we defined:
    - for [3] we will emit 'gain-on-sale'
*/

export default function SidebarText({ onReferenceClick }) {
  return (
    <div className="sidebar">
      <h2>Analysis</h2>

      <p>
        No extraordinary or one-off items affecting EBITDA were reported in Maersk’s Q2 2025 results.
        The report explicitly notes that EBITDA improvements stemmed from operational performance—including volume growth, cost control,
        and margin improvement across Ocean, Logistics &amp; Services, and Terminals segments <sup>[1]</sup><sup>[2]</sup>.
        Gains or losses from asset sales, which could qualify as extraordinary items, are shown separately under EBIT and not included in EBITDA.
        The gain on sale of non-current assets was USD 25 m in Q2 2025, significantly lower than USD 208 m in Q2 2024, but these affect EBIT, not EBITDA <sup>[3]</sup>.
      </p>

      <h3>Findings</h3>
      <ol>
        <li>Page 3 — Highlights Q2 2025: EBITDA increase (USD 2.3 bn vs USD 2.1 bn prior year) attributed to operational improvements; no mention of extraordinary or one-off items. <button onClick={() => onReferenceClick('page-3')}>[1]</button></li>
        <li>Page 5 — Review Q2 2025: EBITDA rise driven by higher revenue and cost control across all segments; no extraordinary gains or losses included. <button onClick={() => onReferenceClick('page-5')}>[2]</button></li>
        <li>Page 15 — Condensed Income Statement: Gain on sale of non-current assets USD 25 m (vs USD 208 m prior year) reported separately below EBITDA; therefore, not part of EBITDA. <button onClick={() => onReferenceClick('gain-on-sale')}>[3]</button></li>
      </ol>

      <h4>Supporting Evidence</h4>
      <p>
        A.P. Moller – Maersk Q2 2025 Interim Report (see uploaded PDF). Use the references above to jump to the related PDF region.
      </p>

      <div style={{ marginTop: 16 }}>
        <small>Click <strong>[3]</strong> to highlight the "Gain on sale of non-current assets" line on page 15.</small>
      </div>
    </div>
  );
}
