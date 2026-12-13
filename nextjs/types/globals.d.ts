export {};

declare global {
  interface CustomJwtSessionClaims {
    membership?: { workspaceId: string; role: "owner" | "admin" | "member" }[];
    isOnboardingComplete?: boolean;
  }
}
