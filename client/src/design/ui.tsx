import React from "react";
import { c } from "./tokens";

export const GlobalMotionStyles: React.FC = () => (
  <style>{`
    body { background-color: ${c.paper}; }
    @keyframes pnPulse { 0%,100% { opacity: 0.4 } 50% { opacity: 0.72 } }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important;
        scroll-behavior: auto !important;
      }
    }
    :focus-visible {
      outline: 2px solid ${c.route};
      outline-offset: 2px;
    }
  `}</style>
);
