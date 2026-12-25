import type { ClerkSessionClaim } from "@/lib/entity";

export {};

declare global {
  interface CustomJwtSessionClaims extends Partial<ClerkSessionClaim> {}
}
