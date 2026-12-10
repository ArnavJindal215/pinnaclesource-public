import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { Cairn } from "../product/Tutorial";
import "./legal.css";

const NotFoundPage: React.FC = () => {
  useProductGround();
  const { pathname } = useLocation();
  const inApp = pathname.startsWith("/app");

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    const had = document.title;
    document.title = "Page not found · Pinnacle";
    return () => { meta.remove(); document.title = had; };
  }, []);

  return (
    <div className="pn lg">
      <header className="lg-top">
        <Link to="/" className="lg-home"><Mark size={18} />Pinnacle</Link>
      </header>
      <main className="lg-doc">
        <Cairn mood="point" size={96} />
        <p className="lg-eyebrow">404</p>
        <h1>This page doesn’t exist</h1>
        <p>You've wandered off the route. The address may be mistyped, or the page may have moved.</p>
        <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap", marginTop: "1.6rem" }}>
          <Link to={inApp ? "/app" : "/"} className="pn-btn pn-btn--primary pn-btn--lg">
            {inApp ? "Back to the Record" : "Back to the start"}
          </Link>
          {!inApp && <Link to="/auth" className="pn-btn pn-btn--secondary pn-btn--lg">Sign in</Link>}
        </div>
      </main>
    </div>
  );
};

export default NotFoundPage;
