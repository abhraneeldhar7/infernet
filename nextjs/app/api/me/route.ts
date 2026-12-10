import { NextResponse } from "next/server";

import { ApiError } from "@/lib/api";
import { userService } from "@/lib/services/user";

export async function GET() {
  try {
    const me = await userService.me();
    return NextResponse.json(me);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ detail: error.message }, { status: error.status });
    }
    return NextResponse.json({ detail: "failed to load user" }, { status: 500 });
  }
}
