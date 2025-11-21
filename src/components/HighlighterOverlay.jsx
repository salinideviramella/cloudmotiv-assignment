import React from 'react';



export default function HighlighterOverlay({ dims, region }) {
  if (!dims || !region) return null;

  const top = region.topPct * dims.height;
  const left = region.leftPct * dims.width;
  const width = region.widthPct * dims.width;
  const height = region.heightPct * dims.height;

  const style = {
    position: 'absolute',
    top: top + 'px',
    left: left + 'px',
    width: width + 'px',
    height: height + 'px',
    background: 'rgba(255, 255, 0, 0.55)',
    pointerEvents: 'none',
    borderRadius: '3px',
    boxShadow: '0 0 0 2px rgba(255,255,0,0.15) inset',
    zIndex: 9999
  };

  return <div style={style} />;
}
