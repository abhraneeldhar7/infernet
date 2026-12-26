import { bootstrapService, type Bootstrap } from "@/lib/services/bootstrap";

let bootstrapPromise: Promise<Bootstrap> | null = null;

export function getClientBootstrap(): Promise<Bootstrap> {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrapService.get().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}
