import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-helpers";
import { listUsersForAdmin } from "@/lib/models/User";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const filterParam = request.nextUrl.searchParams.get("filter");
    const filter = filterParam === "all" ? "all" : "unverified";
    const users = await listUsersForAdmin(filter);

    return NextResponse.json(
      { users },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("Failed to list users for admin:", error);
    return NextResponse.json(
      { error: "Failed to load users" },
      { status: 500 },
    );
  }
}
