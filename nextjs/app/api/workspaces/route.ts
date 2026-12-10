import { NextResponse } from "next/server";

import { ApiError } from "@/lib/api";
import { workspaceService } from "@/lib/services/workspace";

export async function GET() {
  try {
    const workspaces = await workspaceService.list();
    return NextResponse.json(workspaces);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ detail: error.message }, { status: error.status });
    }
    return NextResponse.json({ detail: "failed to load workspaces" }, { status: 500 });
  }
}
