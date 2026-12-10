export type AuthRole = "guest" | "owner";

export interface AuthSession {
  role: AuthRole;
  authenticatedAt: string;
  expiresAt: string;
}

export interface AuthGateState {
  isConfigured: boolean;
  hasActiveSession: boolean;
  role: AuthRole | null;
}
