import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "../route";
import {
  getProfileByUserId,
  createProfile,
  updateProfile,
} from "@/lib/models/Profile";
import { getAuthFromCookies } from "@/lib/jwt";
import { REQUIRED_SOCIAL_LINK_ERROR } from "@/lib/social-links";

vi.mock("@/lib/models/Profile", () => ({
  getProfileByUserId: vi.fn(),
  createProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock("@/lib/models/User", () => ({
  updateUserName: vi.fn(),
}));

vi.mock("@/lib/jwt", () => ({
  clearAuthCookie: vi.fn(),
  getAuthFromCookies: vi.fn(),
  refreshAuthToken: vi.fn(),
  setAuthCookie: vi.fn(),
  shouldRefreshToken: vi.fn().mockReturnValue(false),
  signAuthToken: vi.fn().mockReturnValue("token"),
}));

const AUTH_SESSION = {
  user: { id: "507f1f77bcf86cd799439011", email: "ada@example.com", name: "Ada" },
  payload: { sub: "507f1f77bcf86cd799439011", exp: 9999999999 },
};

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/users/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/users/profile social link requirement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAuthFromCookies).mockReturnValue(
      AUTH_SESSION as unknown as ReturnType<typeof getAuthFromCookies>,
    );
  });

  it("rejects profile creation when no LinkedIn, X, or Instagram link is provided", async () => {
    vi.mocked(getProfileByUserId).mockResolvedValue(null);

    const res = await POST(
      makeRequest({
        links: { github: "https://github.com/ada" },
        background: "AI engineer",
      }),
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe(REQUIRED_SOCIAL_LINK_ERROR);
    expect(createProfile).not.toHaveBeenCalled();
  });

  it("allows profile creation with a valid LinkedIn, X, or Instagram link", async () => {
    vi.mocked(getProfileByUserId).mockResolvedValue(null);
    vi.mocked(createProfile).mockResolvedValue({
      _id: "p1",
      userId: AUTH_SESSION.user.id,
      links: { instagram: "https://www.instagram.com/ada" },
      background: "",
      seeking: "networking",
      chapters: [],
      resumeVisibleToMembers: false,
      badges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await POST(
      makeRequest({
        links: { instagram: "https://www.instagram.com/ada" },
      }),
    );

    expect(res.status).toBe(200);
    expect(createProfile).toHaveBeenCalledTimes(1);
  });

  it("rejects mismatched social domain on creation", async () => {
    vi.mocked(getProfileByUserId).mockResolvedValue(null);

    const res = await POST(
      makeRequest({
        links: { linkedin: "https://example.com/in/ada" },
      }),
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/linkedin\.com/);
    expect(createProfile).not.toHaveBeenCalled();
  });

  it("allows updating an existing profile without adding a social link", async () => {
    vi.mocked(getProfileByUserId).mockResolvedValue({
      _id: "p1",
      userId: AUTH_SESSION.user.id,
      links: {},
      background: "Old bio",
      seeking: "networking",
      chapters: [],
      resumeVisibleToMembers: false,
      badges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(updateProfile).mockResolvedValue({
      _id: "p1",
      userId: AUTH_SESSION.user.id,
      links: {},
      background: "Updated bio",
      seeking: "networking",
      chapters: [],
      resumeVisibleToMembers: false,
      badges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await POST(
      makeRequest({
        links: {},
        background: "Updated bio",
      }),
    );

    expect(res.status).toBe(200);
    expect(updateProfile).toHaveBeenCalledTimes(1);
  });
});
