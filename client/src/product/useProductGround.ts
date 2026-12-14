import { useEffect } from "react";

export function useProductGround(): void {
  useEffect(() => {
    const { body, documentElement: html } = document;
    const prevBody = body.style.backgroundColor;
    const prevHtml = html.style.backgroundColor;
    body.style.backgroundColor = "#0B0C0E";
    html.style.backgroundColor = "#0B0C0E";
    return () => {
      body.style.backgroundColor = prevBody;
      html.style.backgroundColor = prevHtml;
    };
  }, []);
}
