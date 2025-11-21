import React, { useState } from 'react';
import PdfViewer from '../components/PdfViewer';
import SidebarText from '../components/SidebarText';

export default function Home() {
  // "gain-on-sale" is the id we use for the [3] reference
  const [activeHighlight, setActiveHighlight] = useState(null);

  return (
    <div className="app-container">
      <div className="left-pane">
        <PdfViewer highlightId={activeHighlight} />
      </div>
      <div className="right-pane">
        <SidebarText onReferenceClick={(refId) => setActiveHighlight(refId)} />
      </div>
    </div>
  );
}
