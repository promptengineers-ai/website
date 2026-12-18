import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/auth-helpers", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/models/User", () => ({
  listUsersForAdmin: vi.fn(),
}));

import { GET } from "../route";
import { requireAdmin } from "@/lib/auth-helpers";
import { listUsersForAdmin } from "@/lib/models/User";

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockListUsersForAdmin = vi.mocked(listUsersForAdmin);

function makeRequest(query = "") {
  return new NextRequest(`http://localhost/api/admin/users${query}`, {
    method: "GET",
  });
}

describe("GET /api/admin/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const response = await GET(makeRequest());
    expect(response.status).toBe(401);
    expect(mockListUsersForAdmin).not.toHaveBeenCalled();
  });

  it("returns 403 when user is not an admin", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const response = await GET(makeRequest());
    expect(response.status).toBe(403);
    expect(mockListUsersForAdmin).not.toHaveBeenCalled();
  });

  it("defaults to listing unverified users", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: true,
      auth: { user: { id: "admin-1", email: "admin@example.com" } },
      user: { _id: "admin-1", isAdmin: true } as never,
    });
    const users = [
      {
        id: "user-1",
        name: "Ada Lovelace",
        email: "ada@example.com",
        emailVerified: false,
        isAdmin: false,
        createdAt: new Date("2026-12-17T00:00:00.000Z"),
      },
    ];
    mockListUsersForAdmin.mockResolvedValue(users);

    const response = await GET(makeRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mockListUsersForAdmin).toHaveBeenCalledWith("unverified");

    const body = await response.json();
    expect(body.users).toHaveLength(1);
    expect(body.users[0].email).toBe("ada@example.com");
    expect(body.users[0].emailVerified).toBe(false);
  });

  it("supports filter=all", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: true,
      auth: { user: { id: "admin-1", email: "admin@example.com" } },
      user: { _id: "admin-1", isAdmin: true } as never,
    });
    mockListUsersForAdmin.mockResolvedValue([]);

    const response = await GET(makeRequest("?filter=all"));
    expect(response.status).toBe(200);
    expect(mockListUsersForAdmin).toHaveBeenCalledWith("all");
  });
});
