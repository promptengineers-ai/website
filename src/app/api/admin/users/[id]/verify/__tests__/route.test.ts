import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/auth-helpers", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/models/User", () => ({
  getUserById: vi.fn(),
  updateUserEmailVerified: vi.fn(),
  clearVerificationToken: vi.fn(),
  setVerifiedEmailNotifiedAt: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendAccountVerifiedEmail: vi.fn(),
}));

import { POST } from "../route";
import { requireAdmin } from "@/lib/auth-helpers";
import { sendAccountVerifiedEmail } from "@/lib/email";
import {
  clearVerificationToken,
  getUserById,
  setVerifiedEmailNotifiedAt,
  updateUserEmailVerified,
} from "@/lib/models/User";

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetUserById = vi.mocked(getUserById);
const mockUpdateUserEmailVerified = vi.mocked(updateUserEmailVerified);
const mockClearVerificationToken = vi.mocked(clearVerificationToken);
const mockSetVerifiedEmailNotifiedAt = vi.mocked(setVerifiedEmailNotifiedAt);
const mockSendAccountVerifiedEmail = vi.mocked(sendAccountVerifiedEmail);

const TARGET_ID = "507f1f77bcf86cd799439011";

function makeRequest(id: string, body?: Record<string, unknown>) {
  return new NextRequest(`http://localhost/api/admin/users/${id}/verify`, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function allowAdmin() {
  mockRequireAdmin.mockResolvedValue({
    ok: true,
    auth: { user: { id: "admin-1", email: "admin@example.com" } },
    user: { _id: "admin-1", isAdmin: true } as never,
  });
}

describe("POST /api/admin/users/[id]/verify", () => {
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

    const response = await POST(makeRequest("not-an-id"), {
      params: { id: "not-an-id" },
    });
    expect(response.status).toBe(400);
    expect(mockGetUserById).not.toHaveBeenCalled();
  });

  it("returns 404 when the user does not exist", async () => {
    allowAdmin();
    mockGetUserById.mockResolvedValue(null);

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(404);
    expect(mockUpdateUserEmailVerified).not.toHaveBeenCalled();
  });

  it("returns 200 idempotently when user is already verified", async () => {
    allowAdmin();
    mockGetUserById.mockResolvedValue({
      _id: TARGET_ID,
      email: "member@example.com",
      name: "Member",
      passwordHash: "hash",
      isAdmin: false,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const response = await POST(makeRequest(TARGET_ID, { notifyUser: true }), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(200);
    expect(mockUpdateUserEmailVerified).not.toHaveBeenCalled();
    expect(mockClearVerificationToken).not.toHaveBeenCalled();
    expect(mockSendAccountVerifiedEmail).not.toHaveBeenCalled();
  });

  it("verifies an unverified user without emailing when notifyUser is omitted", async () => {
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
    mockUpdateUserEmailVerified.mockResolvedValue(undefined);
    mockClearVerificationToken.mockResolvedValue(undefined);

    const response = await POST(makeRequest(TARGET_ID), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(200);
    expect(mockUpdateUserEmailVerified).toHaveBeenCalledWith(TARGET_ID, true);
    expect(mockClearVerificationToken).toHaveBeenCalledWith(TARGET_ID);
    expect(mockSendAccountVerifiedEmail).not.toHaveBeenCalled();

    const body = await response.json();
    expect(body.notified).toBe(false);
    expect(body.user).toEqual({
      id: TARGET_ID,
      email: "member@example.com",
      name: "Member",
      emailVerified: true,
    });
  });

  it("sends a notification email when notifyUser is true", async () => {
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
    const notifiedAt = new Date("2026-12-18T21:50:00.000Z");
    mockUpdateUserEmailVerified.mockResolvedValue(undefined);
    mockClearVerificationToken.mockResolvedValue(undefined);
    mockSendAccountVerifiedEmail.mockResolvedValue(undefined);
    mockSetVerifiedEmailNotifiedAt.mockResolvedValue(notifiedAt);

    const response = await POST(makeRequest(TARGET_ID, { notifyUser: true }), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(200);
    expect(mockSendAccountVerifiedEmail).toHaveBeenCalledWith(
      "member@example.com",
      "Member",
    );
    expect(mockSetVerifiedEmailNotifiedAt).toHaveBeenCalledWith(TARGET_ID);

    const body = await response.json();
    expect(body.notified).toBe(true);
    expect(body.verifiedEmailNotifiedAt).toBe(notifiedAt.toISOString());
    expect(body.notificationError).toBeUndefined();
  });

  it("still returns 200 when notification email fails behind the scenes", async () => {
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
    mockUpdateUserEmailVerified.mockResolvedValue(undefined);
    mockClearVerificationToken.mockResolvedValue(undefined);
    mockSendAccountVerifiedEmail.mockRejectedValue(
      new Error("Resend not configured"),
    );

    const response = await POST(makeRequest(TARGET_ID, { notifyUser: true }), {
      params: { id: TARGET_ID },
    });
    expect(response.status).toBe(200);
    expect(mockUpdateUserEmailVerified).toHaveBeenCalledWith(TARGET_ID, true);

    const body = await response.json();
    expect(body.notified).toBe(false);
    expect(body.notificationError).toContain("notification email");
    expect(body.user.emailVerified).toBe(true);
  });
});
