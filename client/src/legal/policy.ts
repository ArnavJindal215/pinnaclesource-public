export const PRIVACY_POLICY_VERSION = "2026-10-03";
export const PRIVACY_POLICY_EFFECTIVE = "3 October 2026";
export const PRIVACY_PATH = "/privacy";
export const TERMS_PATH = "/terms";
export const CONTACT_EMAIL = "support@climbpinnacle.org";
export const OPERATOR = "Arnav Jindal";

export const ADULT_AGE = 18;

export const ageFrom = (birth: string): number => {
  const [y, m, d] = birth.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
};

export const PENDING_CONSENT_KEY = "pinnacle.policy-agreed";
