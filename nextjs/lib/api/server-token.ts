import { cache } from "react";
import { auth } from "@clerk/nextjs/server";

export const getServerToken = cache(async (): Promise<string | null> => {
  const { getToken } = await auth();
  return getToken();
});
