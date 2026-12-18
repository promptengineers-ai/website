import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/auth-helpers", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/models/User", () => ({
  listUsersForAdmin: vi.fn(),
}));

vi.mock("@/lib/models/Profile", () => ({
  getProfilesByUserIds: vi.fn(),
}));

import { GET } from "../route";
import { requireAdmin } from "@/lib/auth-helpers";
import { listUsersForAdmin } from "@/lib/models/User";
import { getProfilesByUserIds } from "@/lib/models/Profile";

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockListUsersForAdmin = vi.mocked(listUsersForAdmin);
const mockGetProfilesByUserIds = vi.mocked(getProfilesByUserIds);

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
        verifiedEmailNotifiedAt: null,
        profileReminderSentAt: null,
      },
    ];
    mockListUsersForAdmin.mockResolvedValue(users);
    mockGetProfilesByUserIds.mockResolvedValue(
      new Map([
        [
          "user-1",
          {
            _id: "profile-1",
            userId: "user-1",
            links: { github: "https://github.com/ada" },
            background: "<p>AI Engineer</p>",
            seeking: "networking",
            chapters: ["plano"],
            isPublic: true,
            avatarUrl: "",
            badges: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      ]),
    );

    const response = await GET(makeRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mockListUsersForAdmin).toHaveBeenCalledWith("unverified");

    const body = await response.json();
    expect(body.users).toHaveLength(1);
    expect(body.users[0].email).toBe("ada@example.com");
    expect(body.users[0].emailVerified).toBe(false);
    expect(body.users[0].profile).toEqual({
      isPublic: true,
      seeking: "networking",
      chapters: ["plano"],
      linksCount: 1,
      hasBackground: true,
      hasProfileDetails: true,
    });
  });

  it("supports filter=all", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: true,
      auth: { user: { id: "admin-1", email: "admin@example.com" } },
      user: { _id: "admin-1", isAdmin: true } as never,
    });
    mockListUsersForAdmin.mockResolvedValue([]);
    mockGetProfilesByUserIds.mockResolvedValue(new Map());

    const response = await GET(makeRequest("?filter=all"));
    expect(response.status).toBe(200);
    expect(mockListUsersForAdmin).toHaveBeenCalledWith("all");
  });
});
