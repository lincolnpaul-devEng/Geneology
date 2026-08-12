"use client";

import DotPattern from "./dot-pattern-1";

export function Quote() {
  return (
    <div className="quote-panel">
      <DotPattern width={5} height={5} className="dot-pattern" />

      <div className="quote-accent-dot top-left" />
      <div className="quote-accent-dot bottom-left" />
      <div className="quote-accent-dot top-right" />
      <div className="quote-accent-dot bottom-right" />

      <p className="quote-eyebrow">I believe</p>
      <div className="quote-text">
        <div className="quote-cluster">
          <h1>"Design should be</h1>
          <p className="quote-light">easy to</p>
        </div>
        <div className="quote-cluster">
          <p className="quote-light">understand</p>
          <h1>because</h1>
          <p className="quote-light">simple</p>
        </div>
        <div className="quote-cluster">
          <p className="quote-light">ideas</p>
          <h1>are quicker to</h1>
        </div>
        <h1>grasp..."</h1>
      </div>
      <p className="quote-copy">
        A premium animation-ready hero panel built to layer clean typography, tactile accents, and a subtle pattern texture.
      </p>
    </div>
  );
}
