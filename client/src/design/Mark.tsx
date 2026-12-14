import React from "react";

const FAULT =
  "M3 29 H29 V16.5 L3 23.5 Z " +
  "M6 19.5 L29 13 V3 L6 10 Z";

export const Mark: React.FC<{
  size?: number | string;
  className?: string;
  ink?: string;
}> = ({ size = 24, className, ink = "currentColor" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <path d={FAULT} fill={ink} />
  </svg>
);

export default Mark;
