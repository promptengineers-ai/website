import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/auth-helpers", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/models/User", () => ({
  getUserById: vi.fn(),
  setProfileReminderSentAt: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendProfileReminderEmail: vi.fn(),
}));

import { POST } from "../route";
import { requireAdmin } from "@/lib/auth-helpers";
import { sendProfileReminderEmail } from "@/lib/email";
import { getUserById, setProfileReminderSentAt } from "@/lib/models/User";

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetUserById = vi.mocked(getUserById);
const mockSetProfileReminderSentAt = vi.mocked(setProfileReminderSentAt);
const mockSendProfileReminderEmail = vi.mocked(sendProfileReminderEmail);

const TARGET_ID = "507f1f77bcf86cd799439011";

function makeRequest(id: string) {
  return new NextRequest(
    `http://localhost/api/admin/users/${id}/remind-profile`,
    { method: "POST" },
  );
}

function allowAdmin() {
  mockRequireAdmin.mockResolvedValue({
    ok: true,
    auth: { user: { id: "admin-1", email: "admin@example.com" } },
    user: { _id: "admin-1", isAdmin: true } as never,
  });
}

describe("POST /api/admin/users/[id]/remind-profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 when caller is not an admin", async () => {
    mockRequireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(403);
    expect(mockGetUserById).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid ObjectId", async () => {
    allowAdmin();

    const response = await POST(makeRequest("bad-id"), {
      params: { id: "bad-id" },
    });
    expect(response.status).toBe(400);
  });

  it("returns 404 when user does not exist", async () => {
    allowAdmin();
    mockGetUserById.mockResolvedValue(null);

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(404);
  });

  it("returns 502 when sending the reminder fails", async () => {
    allowAdmin();
    mockGetUserById.mockResolvedValue({
      _id: TARGET_ID,
      email: "member@example.com",
      name: "Member",
      passwordHash: "hash",
      isAdmin: false,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockSendProfileReminderEmail.mockRejectedValue(new Error("Resend failed"));

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(502);
    expect(mockSetProfileReminderSentAt).not.toHaveBeenCalled();
  });

  it("sends the profile reminder email and records profileReminderSentAt", async () => {
    allowAdmin();
    const remindedAt = new Date("2026-12-18T21:55:00.000Z");
    mockGetUserById.mockResolvedValue({
      _id: TARGET_ID,
      email: "member@example.com",
      name: "Member",
      passwordHash: "hash",
      isAdmin: false,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockSendProfileReminderEmail.mockResolvedValue(undefined);
    mockSetProfileReminderSentAt.mockResolvedValue(remindedAt);

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(200);
    expect(mockSendProfileReminderEmail).toHaveBeenCalledWith(
      "member@example.com",
      "Member",
    );
    expect(mockSetProfileReminderSentAt).toHaveBeenCalledWith(TARGET_ID);

    const body = await response.json();
    expect(body.profileReminderSentAt).toBe(remindedAt.toISOString());
  });
});
