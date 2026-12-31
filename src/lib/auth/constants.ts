export const AUTH_COOKIES = {
  guestSession: "ascu_guest_session",
  ownerSession: "ascu_owner_session",
  guestBirthdayPathCapability: "ascu_guest_birthday_path_cap",
} as const;

export const APP_ROUTES = {
  entrance: "/",
  garden: "/garden",
  ownerDashboard: "/owner",
  ownerLogin: "/owner/login",
  health: "/api/health",
} as const;

export const GUEST_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const BIRTHDAY_PATH_INTENT_STORAGE_KEY = "ascu:birthday-path-intent";
export const BIRTHDAY_PATH_INTENT_TTL_MS = 5 * 60 * 1000;

export const RATE_LIMIT_POLICY = {
  entranceAttemptsPerWindow: 5,
  windowSeconds: 900, // 15 minutes
} as const;
