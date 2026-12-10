import React, { useLayoutEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { CONTACT_EMAIL, OPERATOR, PRIVACY_PATH, PRIVACY_POLICY_EFFECTIVE, PRIVACY_POLICY_VERSION } from "./policy";
import "./legal.css";

const SECTIONS = [
  ["agreement", "About these Terms"],
  ["eligibility", "Who may use Pinnacle"],
  ["account", "Your account"],
  ["service", "The Service"],
  ["use", "Acceptable use"],
  ["code", "Code you write"],
  ["content", "Our content"],
  ["results", "Results and accuracy"],
  ["ending", "Suspension and closure"],
  ["disclaimer", "Disclaimers"],
  ["liability", "Limitation of liability"],
  ["privacy", "Privacy"],
  ["changes", "Changes to these Terms"],
  ["law", "Governing law"],
  ["contact", "Contact"],
] as const;

const Mail: React.FC = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

const TermsPage: React.FC = () => {
  useProductGround();
  const { hash } = useLocation();

  useLayoutEffect(() => {
    const instant = "instant" as ScrollBehavior;
    const place = () => {
      const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target) target.scrollIntoView({ behavior: instant });
      else window.scrollTo({ top: 0, left: 0, behavior: instant });
    };
    place();
    const id = requestAnimationFrame(place);
    return () => cancelAnimationFrame(id);
  }, [hash]);

  return (
    <div className="pn lg">
      <header className="lg-top">
        <Link to="/" className="lg-home"><Mark size={18} />Pinnacle</Link>
      </header>

      <main className="lg-doc">
        <p className="lg-eyebrow">Legal</p>
        <h1>Terms of Use</h1>
        <p className="lg-meta">
          Effective {PRIVACY_POLICY_EFFECTIVE} · Version {PRIVACY_POLICY_VERSION}
        </p>

        <nav className="lg-toc" aria-label="Contents">
          <ol>
            {SECTIONS.map(([id, title]) => (
              <li key={id}><a href={`#${id}`}>{title}</a></li>
            ))}
          </ol>
        </nav>

        <section id="agreement">
          <h2>1. About these Terms</h2>
          <p>
            These Terms of Use (the “Terms”) are an agreement between you and
            {" "}{OPERATOR}, who operates Pinnacle (“Pinnacle”, “we”, “us” or
            “our”), the website at climbpinnacle.org and the learning platform
            available through it (together, the “Service”).
          </p>
          <p>
            By creating an account or using the Service, you agree to these Terms
            and to our <Link to={PRIVACY_PATH}>Privacy Policy</Link>. If you do
            not agree, do not use the Service.
          </p>
        </section>

        <section id="eligibility">
          <h2>2. Who may use Pinnacle</h2>
          <p>
            Pinnacle is open to learners of any age. If you are under 18, a
            parent or legal guardian must consent before your account can be
            used. When you create an account we ask for your date of birth; if
            you are under 18, we ask for your parent’s or guardian’s email
            address and send them a request, and your account opens once they
            consent. A parent or guardian who consents accepts these Terms on
            the child’s behalf and is responsible for the child’s use of the
            Service.
          </p>
          <p>
            You must give accurate information when you create an account,
            including your date of birth, and you must not create an account on
            behalf of anyone else except as their parent or guardian.
          </p>
        </section>

        <section id="account">
          <h2>3. Your account</h2>
          <ul>
            <li>Keep your sign-in details secure and do not share your account. You are responsible for activity on it.</li>
            <li>Each account is for one person. Do not create accounts by automated means.</li>
            <li>Tell us promptly at <Mail /> if you believe your account has been used without your permission.</li>
            <li>You may delete your account at any time from your Profile page. Deletion is immediate and cannot be undone.</li>
          </ul>
        </section>

        <section id="service">
          <h2>4. The Service</h2>
          <p>
            The Service is currently provided free of charge. We may add, change
            or remove content and features, and we do not guarantee that the
            Service will always be available or free of interruption. If we ever
            introduce paid features, we will tell you in advance, and nothing
            will be charged without your agreement.
          </p>
        </section>

        <section id="use">
          <h2>5. Acceptable use</h2>
          <p>You must not:</p>
          <ul>
            <li>access, or attempt to access, another person’s account or data;</li>
            <li>interfere with, overload, probe or attack the Service or the infrastructure it runs on, including by submitting code intended to escape the environment it runs in, attack other systems, generate network traffic, mine cryptocurrency or consume resources excessively;</li>
            <li>copy or collect the Service’s content by automated means;</li>
            <li>misrepresent your age or identity, or impersonate anyone;</li>
            <li>use the Service for anything unlawful, harmful or fraudulent; or</li>
            <li>help or encourage anyone else to do any of these things.</li>
          </ul>
        </section>

        <section id="code">
          <h2>6. Code you write</h2>
          <p>
            You own the code you write. You give us a limited, non-exclusive
            permission to store it, run it and show it back to you, only as
            needed to provide the Service, for example to grade an answer or
            to show you your past attempts. We do not publish your code, and we
            do not use it to train artificial intelligence models.
          </p>
          <p>
            Do not submit code that you are not entitled to share, or that
            contains passwords, access keys or other people’s personal data.
          </p>
        </section>

        <section id="content">
          <h2>7. Our content</h2>
          <p>
            The lessons, questions, tests, explanations, design, software and
            the Pinnacle name and mark belong to us or to the people who licensed
            them to us. You may use them for your own personal, non-commercial
            learning. You may not copy, republish, sell or build a competing
            product from them without our written permission, except as the law
            allows.
          </p>
        </section>

        <section id="results">
          <h2>8. Results and accuracy</h2>
          <p>
            Pinnacle is an educational service. We work to keep its content
            accurate, but it may contain errors. Grades are produced
            automatically, by answer keys and by running your code against
            tests, and may occasionally be wrong. Progress, levels and results
            on Pinnacle are not a qualification, certification or credential.
          </p>
        </section>

        <section id="ending">
          <h2>9. Suspension and closure</h2>
          <p>
            We may suspend or close an account that breaches these Terms, or that
            puts the Service or its users at risk. Where it is lawful and safe to
            do so, we will tell you why. You may stop using the Service and delete
            your account at any time.
          </p>
        </section>

        <section id="disclaimer">
          <h2>10. Disclaimers</h2>
          <p>
            To the extent the law allows, the Service is provided “as is” and
            “as available”, without warranties of any kind, whether express or
            implied, including warranties of fitness for a particular purpose.
            Nothing in these Terms affects rights you have under consumer
            protection law that cannot be excluded or limited.
          </p>
        </section>

        <section id="liability">
          <h2>11. Limitation of liability</h2>
          <p>
            To the extent the law allows, we are not liable for any indirect,
            incidental, special or consequential loss, or for any loss of data,
            progress or opportunity, arising from your use of the Service or
            your inability to use it. Nothing in these Terms limits or excludes
            liability for death or personal injury caused by negligence, for
            fraud, or for anything else that cannot lawfully be limited or
            excluded.
          </p>
        </section>

        <section id="privacy">
          <h2>12. Privacy</h2>
          <p>
            How we collect and use personal data, including a child’s, is set out
            in the <Link to={PRIVACY_PATH}>Privacy Policy</Link>, which forms
            part of these Terms.
          </p>
        </section>

        <section id="changes">
          <h2>13. Changes to these Terms</h2>
          <p>
            We may update these Terms. The effective date and version at the top
            of this page show when they last changed. If a change is material,
            we will tell you before it takes effect, and you will be asked to
            review and accept the updated Terms the next time you use the
            Service. If you do not accept them, you may delete your account.
          </p>
        </section>

        <section id="law">
          <h2>14. Governing law</h2>
          <p>
            These Terms are governed by the laws of India, and the courts of
            India have jurisdiction over any dispute arising from them. This
            does not take away any mandatory protection given to you by the law
            of the country in which you live.
          </p>
        </section>

        <section id="contact">
          <h2>15. Contact</h2>
          <p>Questions about these Terms can be sent to <Mail />.</p>
        </section>
      </main>

      <footer className="lg-foot">
        <Link to="/">Pinnacle</Link>
        <span>·</span>
        <Link to={PRIVACY_PATH}>Privacy Policy</Link>
        <span>·</span>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </footer>
    </div>
  );
};

export default TermsPage;
