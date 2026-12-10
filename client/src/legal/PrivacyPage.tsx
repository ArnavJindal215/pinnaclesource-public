import React, { useLayoutEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mark } from "../design/Mark";
import { useProductGround } from "../product/useProductGround";
import { CONTACT_EMAIL, PRIVACY_POLICY_EFFECTIVE, PRIVACY_POLICY_VERSION } from "./policy";
import "./legal.css";

type Provider = { name: string; purpose: string; data: string; where: string };

const PROVIDERS: Provider[] = [
  {
    name: "Supabase",
    purpose: "Database, user authentication and server-side functions.",
    data: "Your account, profile and learning records; sign-in and security logs, which include IP addresses.",
    where: "European Union (Ireland).",
  },
  {
    name: "Vercel",
    purpose: "Hosting and delivering the website, and counting page views.",
    data: "IP address, browser information and request logs. For audience "
        + "measurement: page address, referring site, country, device and "
        + "browser type, with visitors counted by a daily value that is not stored.",
    where: "Global network; the company is based in the United States.",
  },
  {
    name: "Resend",
    purpose: "Sending account emails (sign-in links, account confirmations, password resets and security notices) and consent requests to parents or guardians.",
    data: "The recipient’s email address and the content of those emails.",
    where: "United States.",
  },
  {
    name: "Fly.io",
    purpose: "Running code you submit for grading, in an isolated environment.",
    data: "The code you submit and information that identifies your account.",
    where: "United States and other regions.",
  },
  {
    name: "Google",
    purpose: "Optional sign-in with Google.",
    data: "The details you authorise Google to share.",
    where: "United States.",
  },
  {
    name: "GitHub",
    purpose: "Optional sign-in with GitHub.",
    data: "The details you authorise GitHub to share.",
    where: "United States.",
  },
  {
    name: "jsDelivr",
    purpose: "Delivering the code runtime that runs in your browser.",
    data: "Your IP address and browser information.",
    where: "Global network.",
  },
];

const SECTIONS = [
  ["summary", "Summary"],
  ["who", "Who we are"],
  ["collect", "Personal data we collect"],
  ["use", "How we use personal data"],
  ["ai", "Artificial intelligence"],
  ["code", "Code you write"],
  ["share", "Third parties we share data with"],
  ["transfers", "International transfers"],
  ["retention", "Retention and deletion"],
  ["security", "Security"],
  ["rights", "Your rights"],
  ["children", "Children"],
  ["storage", "Cookies and local storage"],
  ["changes", "Changes to this policy"],
  ["contact", "Contact"],
] as const;

const Mail: React.FC = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

const PrivacyPage: React.FC = () => {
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
        <h1>Privacy Policy</h1>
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

        <section id="summary">
          <h2>1. Summary</h2>
          <ul>
            <li>We collect the personal data needed to run your account and to record your learning progress.</li>
            <li>We do not sell your personal data. We do not show advertising, and we do not use analytics or tracking cookies.</li>
            <li>We do not use artificial intelligence to process your personal data, and we do not use your data to train AI models.</li>
            <li>You can delete your account, and the data linked to it, at any time from your Profile page.</li>
            <li>If you are under 18, a parent or guardian must consent before your account can be used.</li>
          </ul>
          <p>The rest of this policy sets out these points in full.</p>
        </section>

        <section id="who">
          <h2>2. Who we are</h2>
          <p>
            Pinnacle (“Pinnacle”, “we”, “us” or “our”) is the website at
            climbpinnacle.org and the learning platform available through it
            (together, the “Service”). The Service is operated by Arnav Jindal,
            an individual based in India, who decides how and why the personal
            data described in this policy is processed and is responsible for it
            (the “data controller”, or “data fiduciary” under Indian law).
          </p>
          <p>Questions about this policy or about your data can be sent to <Mail />.</p>
        </section>

        <section id="collect">
          <h2>3. Personal data we collect</h2>

          <h3>3.1 Information you provide</h3>
          <ul>
            <li><strong>Account details:</strong> your name, your email address, your date of birth and, if you create a password, the password itself. Passwords are received and stored only in hashed form by our authentication provider; we never see them.</li>
            <li><strong>Parental consent:</strong> if you are under 18, the email address of the parent or guardian you name, the request we send them, and their answer.</li>
            <li><strong>Profile details:</strong> information you choose to add or change, such as a display name, a username, a short bio and the programming language you are learning.</li>
            <li><strong>Learning activity:</strong> the answers you submit, including code; whether each answer was correct; and the records of your progress, such as expeditions and modules completed, experience points, level, altitude, lives, streaks and boss battle attempts.</li>
            <li><strong>Correspondence:</strong> the content of any message you send us.</li>
          </ul>

          <h3>3.2 Information from sign-in providers</h3>
          <p>
            If you choose to sign in with Google or GitHub, that provider shares
            with us the information you authorise it to share: typically your
            name, your email address, a link to your profile picture and an
            identifier for your account with that provider. We do not receive
            your password for those services.
          </p>

          <h3>3.3 Information collected automatically</h3>
          <ul>
            <li><strong>Technical and log data:</strong> your IP address, browser and device type, and the date and time of requests. These are recorded in server and security logs by the providers that host the Service and handle sign-in.</li>
            <li><strong>Activity times:</strong> when your account was created and when you were last active, which are used to calculate progress and streaks.</li>
          </ul>
          <p>
            <strong>Audience measurement:</strong> we use Vercel Web Analytics,
            provided by the company that already hosts the Service, to count how
            many people visit and which pages they read. It records the page
            address, the site you arrived from, your country, and your device
            and browser type. It sets no cookie. Visitors are counted using a
            value derived from your IP address and browser that changes every
            day and is not stored, so visits cannot be linked to you across
            days, across sites, or to your account.
          </p>
          <p>
            We use no advertising networks and no cross-site tracking of any
            kind. The fonts the site uses are served from our own domain, not by
            a third party.
          </p>

          <h3>3.4 Information we do not collect</h3>
          <p>
            The Service does not accept file uploads. If your profile shows a
            picture, it is a link supplied by Google or GitHub, not a file stored
            by us. We do not collect payment information, precise location, or
            any special category of personal data.
          </p>
        </section>

        <section id="use">
          <h2>4. How we use personal data</h2>
          <p>We use personal data only for the following purposes, and on the following legal bases:</p>
          <ul>
            <li><strong>To provide the Service:</strong> to create and maintain your account, deliver lessons and questions, grade your answers and record your progress. <em>Basis: performance of our agreement with you.</em></li>
            <li><strong>To send account emails:</strong> sign-in links, account confirmations, password resets and security notices, such as confirmation that your password was changed. We do not send marketing email. <em>Basis: performance of our agreement with you, and our legitimate interest in keeping accounts secure.</em></li>
            <li><strong>To obtain a parent’s or guardian’s consent:</strong> for users under 18, we use your date of birth to know that consent is needed, and the parent’s or guardian’s email address to request it and to record their answer. <em>Basis: legal obligation, and the consent of the parent or guardian.</em></li>
            <li><strong>To keep the Service secure:</strong> for example, verifying sign-ins by email and limiting repeated requests to prevent abuse. <em>Basis: our legitimate interests in protecting the Service and its users.</em></li>
            <li><strong>To comply with the law:</strong> where we are legally required to keep or disclose information. <em>Basis: legal obligation.</em></li>
          </ul>
          <p>
            Where we rely on your consent, you may withdraw it at any time; doing
            so does not affect processing that took place before it was withdrawn.
            We do not sell or rent personal data, we do not use it for advertising,
            and we do not make decisions about you by automated means that have
            legal or similarly significant effects.
          </p>
          <p>
            The Service does not display advertising. If that changes, we will
            update this policy before any advertising is shown.
          </p>
        </section>

        <section id="ai">
          <h2>5. Artificial intelligence</h2>
          <p>
            Pinnacle does not use artificial intelligence or machine-learning
            systems to process your personal data. Multiple-choice answers are
            marked against a fixed answer key, and code is marked by running it
            against predefined tests. No AI model reviews, scores or writes
            feedback on your work.
          </p>
          <p>
            We do not use your personal data or the code you submit to train AI
            models, and we do not send either to AI providers. The service
            providers listed in section 7 may operate automated systems of their
            own (for example, to protect their networks against abuse) under
            their own terms; Pinnacle does not use those systems to process your
            data. If any of this changes, we will update this policy before the
            change takes effect and, where the law requires it, ask for your
            consent.
          </p>
        </section>

        <section id="code">
          <h2>6. Code you write</h2>
          <ul>
            <li><strong>Running code.</strong> When you run code to try it out, it is executed inside your own browser, using a code runtime delivered by jsDelivr. It is not sent to us, and neither it nor its output is recorded.</li>
            <li><strong>Drafts.</strong> While you work on a question, your answer is saved as a draft with that attempt, so that it is not lost if you leave the page.</li>
            <li><strong>Submitting code.</strong> When you submit code for grading, it is sent to our grading service, which runs it in a separate, isolated process with fixed limits on processor time (10 seconds), total running time (15 seconds), memory, file size and the creation of further processes. A run that exceeds a limit is stopped and recorded as timed out.</li>
            <li><strong>What is kept.</strong> For each question, we keep the code you submitted, how many of the tests it passed, how many attempts you made, and whether the run timed out or failed. Within an expedition run or a boss battle, a later submission to the same question replaces the earlier one; for individual questions, each attempt is kept as its own record. The output your program prints is shown to you with the result and is not stored, and the grading service does not keep a copy of your code after it has returned the result.</li>
            <li><strong>How long.</strong> All of the above is kept while your account exists, and is deleted with it (see section 9).</li>
          </ul>
        </section>

        <section id="share">
          <h2>7. Third parties we share data with</h2>
          <p>
            We share personal data only with the service providers below, which
            help us operate the Service. They process it on our behalf and under
            their own terms and data protection commitments, and only for the
            purposes described here.
          </p>
          <div className="lg-providers">
            {PROVIDERS.map((p) => (
              <dl key={p.name} className="lg-provider">
                <dt>{p.name}</dt>
                <dd><span>Purpose</span>{p.purpose}</dd>
                <dd><span>Data</span>{p.data}</dd>
                <dd><span>Location</span>{p.where}</dd>
              </dl>
            ))}
          </div>
          <p>We may also disclose personal data where required by law, or where necessary to protect the rights, property or safety of our users or others. If the Service is transferred to another operator, the data would transfer with it and remain subject to this policy.</p>
        </section>

        <section id="transfers">
          <h2>8. International transfers</h2>
          <p>
            Your account and learning data are stored in the European Union. Some
            of the providers listed above process data in the United States or in
            other countries. Where the law requires it, such transfers rely on
            recognised safeguards offered by those providers, such as standard
            contractual clauses.
          </p>
        </section>

        <section id="retention">
          <h2>9. Retention and deletion</h2>
          <ul>
            <li><strong>While your account exists,</strong> we keep your account, profile and learning records so that the Service can work.</li>
            <li><strong>When you delete your account</strong> from the Profile page, your account, your profile and every learning record linked to it are deleted from our active database immediately. Deletion cannot be undone, and the data cannot be recovered through the Service.</li>
            <li><strong>Backups and logs.</strong> Copies may persist for a limited period in our providers’ backups and in server, security and email-delivery logs, after which they are deleted or overwritten according to those providers’ schedules.</li>
            <li><strong>Correspondence</strong> is kept for as long as needed to deal with it.</li>
          </ul>
        </section>

        <section id="security">
          <h2>10. Security</h2>
          <ul>
            <li>All connections to the Service use HTTPS (TLS).</li>
            <li>The database enforces row-level security, so a signed-in account can read and change only its own records. Changes to progress (answers, results, experience and unlocks) are made by server-side functions that check which account is signed in, not by the browser.</li>
            <li>Passwords are stored by our authentication provider as bcrypt hashes; they are never visible to us. Email sign-in is confirmed by a link sent to your address.</li>
            <li>The administrative credentials that can access all data are held only on our servers and are never sent to browsers.</li>
            <li>Code submitted for grading runs in an isolated process with strict resource limits (see section 6).</li>
          </ul>
          <p>
            No system is completely secure. If a breach affects your personal
            data, we will notify you and the relevant authorities where the law
            requires it.
          </p>
        </section>

        <section id="rights">
          <h2>11. Your rights</h2>
          <p>Your rights depend on the law that applies to you.</p>

          <h3>11.1 Everyone</h3>
          <p>
            Whatever law applies, you can edit your profile details and delete
            your account, with all of its data, directly on your Profile page, and
            you can ask us for a copy of the personal data we hold about you.
          </p>

          <h3>11.2 If the EU or UK GDPR applies to you</h3>
          <p>
            You have the right to access your personal data; to have inaccurate
            data rectified; to have it erased; to restrict or object to its
            processing; to receive the data you provided to us in a structured,
            machine-readable format; to withdraw consent at any time where
            processing is based on consent; and to lodge a complaint with a data
            protection supervisory authority.
          </p>

          <h3>11.3 If India’s Digital Personal Data Protection Act, 2023 applies to you</h3>
          <p>
            You have the right to obtain a summary of the personal data we process
            about you and of the processing activities; to have your personal data
            corrected, completed, updated or erased; to have a grievance
            addressed by us and, if it is not resolved, to complain to the Data
            Protection Board of India; to nominate another person to exercise
            these rights in the event of your death or incapacity; and to
            withdraw your consent as easily as you gave it.
          </p>

          <h3>11.4 Elsewhere</h3>
          <p>
            The laws of other places, including some US states, give similar
            rights. We will honour a request made under any law that applies to
            you.
          </p>

          <h3>11.5 Making a request</h3>
          <p>
            Email <Mail /> from the address linked to your account; this address
            also receives grievances. We may need to confirm your identity before
            acting on a request, and we will respond within the time the
            applicable law allows, which is one month where the GDPR applies. We
            will not treat you differently for exercising your rights.
          </p>
        </section>

        <section id="children">
          <h2>12. Children</h2>
          <p>
            Pinnacle is open to learners of any age. When an account is created
            we ask for a date of birth. If the account holder is under 18, the
            account cannot be used until a parent or legal guardian consents: we
            send the parent or guardian a single-use link by email, together with
            this policy and the Terms of Use, and record their answer. We use the
            parent’s or guardian’s email address only to request and record that
            consent and to contact them about the child’s account.
          </p>
          <p>
            A parent or guardian may review the child’s data, ask for it to be
            corrected or deleted, or withdraw consent at any time by writing to
            {" "}<Mail />; when consent is withdrawn, the account is closed and its
            data deleted. If we learn that we hold personal data about a child
            without the consent the law requires, we will delete it.
          </p>
        </section>

        <section id="storage">
          <h2>13. Cookies and local storage</h2>
          <p>
            The Service does not use advertising or analytics cookies, and it does
            not track you across other websites. It uses your browser’s local
            storage only for what the Service needs in order to work: keeping you
            signed in, remembering your light or dark display setting, and
            remembering that you have seen the introductory walkthrough. Clearing
            your browser’s site data removes these and signs you out.
          </p>
        </section>

        <section id="changes">
          <h2>14. Changes to this policy</h2>
          <p>
            We may update this policy. The effective date and version at the top
            of this page show when it last changed. If a change is material, we
            will tell you by email or in the Service before it takes effect, and
            you will be asked to review and accept the updated policy the next
            time you use the Service.
          </p>
        </section>

        <section id="contact">
          <h2>15. Contact</h2>
          <p>For any question about this policy or about your personal data, contact us at <Mail />.</p>
        </section>
      </main>

      <footer className="lg-foot">
        <Link to="/">Pinnacle</Link>
        <span>·</span>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </footer>
    </div>
  );
};

export default PrivacyPage;
