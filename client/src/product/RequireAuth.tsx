import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { LanguageGate } from "./LanguageGate";
import { ConsentGate } from "./ConsentGate";
import { AgeGate, GuardianGate } from "./AgeGate";
import { ADULT_AGE, PRIVACY_POLICY_VERSION, ageFrom } from "../legal/policy";


const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, ready, profile } = useAuth();
  const location = useLocation();

  if (!ready) return null;
  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname + location.search }} replace />;
  }

  if (profile && profile.policy_version !== PRIVACY_POLICY_VERSION) return <ConsentGate />;
  if (profile && !profile.birth_date) return <AgeGate />;
  if (profile && profile.birth_date && ageFrom(profile.birth_date) < ADULT_AGE
      && profile.guardian_status !== "granted") return <GuardianGate />;
  if (profile && !profile.learning_language) return <LanguageGate />;

  return children;
};

export default RequireAuth;
