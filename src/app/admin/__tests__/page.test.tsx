import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockPush = vi.fn();
const mockRouter = { push: mockPush };
const mockToast = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/admin",
}));

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock("@/components/nav/TopNavBar", () => ({
  default: () => <nav data-testid="top-nav" />,
}));

import AdminDashboardPage from "../page";
import { useAuth } from "@/components/auth/AuthProvider";

const mockUseAuth = vi.mocked(useAuth);

describe("AdminDashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("redirects non-admin users to /profile", async () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1", email: "member@example.com", name: "Member" },
      status: "authenticated",
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn(),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          user: { id: "u1", email: "member@example.com", isAdmin: false },
        }),
      }),
    );

    render(<AdminDashboardPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/profile");
    });
  });

  it("lists unverified users and verifies with notification when toggled on", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        name: "Admin",
        isAdmin: true,
      },
      status: "authenticated",
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn(),
    });

    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/auth/session") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            user: { id: "admin-1", email: "admin@example.com", isAdmin: true },
          }),
        });
      }
      if (url.startsWith("/api/admin/users?filter=unverified")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            users: [
              {
                id: "507f1f77bcf86cd799439011",
                name: "Jane Doe",
                email: "jane@example.com",
                emailVerified: false,
                isAdmin: false,
                createdAt: "2026-12-17T12:00:00.000Z",
              },
            ],
          }),
        });
      }
      if (
        url === "/api/admin/users/507f1f77bcf86cd799439011/verify" &&
        init?.method === "POST"
      ) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            message: "User email verified",
            notified: true,
            user: {
              id: "507f1f77bcf86cd799439011",
              name: "Jane Doe",
              email: "jane@example.com",
              emailVerified: true,
            },
          }),
        });
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminDashboardPage />);

    expect(await screen.findByText("jane@example.com")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Notify user by email"));
    fireEvent.click(screen.getByRole("button", { name: "Verify Email" }));
    expect(await screen.findByText("Verify user email")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/users/507f1f77bcf86cd799439011/verify",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ notifyUser: true }),
        }),
      );
      expect(mockToast).toHaveBeenCalledWith(
        "Verified jane@example.com and sent notification email",
        "success",
      );
    });
    expect(
      await screen.findByText("All users have verified email addresses."),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("pe-admin:notify-user-on-verify")).toBe(
      "true",
    );
  });

  it("restores notify preference from localStorage and sends verified email to already-verified user", async () => {
    window.localStorage.setItem("pe-admin:notify-user-on-verify", "true");
    mockUseAuth.mockReturnValue({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        name: "Admin",
        isAdmin: true,
      },
      status: "authenticated",
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn(),
    });

    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/auth/session") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            user: { id: "admin-1", email: "admin@example.com", isAdmin: true },
          }),
        });
      }
      if (url.startsWith("/api/admin/users?filter=unverified")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ users: [] }),
        });
      }
      if (url.startsWith("/api/admin/users?filter=all")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            users: [
              {
                id: "507f1f77bcf86cd799439022",
                name: "Bob Builder",
                email: "bob@example.com",
                emailVerified: true,
                isAdmin: false,
                createdAt: "2026-12-16T12:00:00.000Z",
                verifiedEmailNotifiedAt: null,
                profileReminderSentAt: null,
                profile: {
                  isPublic: false,
                  seeking: "networking",
                  chapters: [],
                  linksCount: 0,
                  hasBackground: false,
                  hasProfileDetails: false,
                },
              },
            ],
          }),
        });
      }
      if (
        url === "/api/admin/users/507f1f77bcf86cd799439022/notify-verified" &&
        init?.method === "POST"
      ) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            message: "Verified email notification sent",
            verifiedEmailNotifiedAt: "2026-12-18T21:55:00.000Z",
          }),
        });
      }
      if (
        url === "/api/admin/users/507f1f77bcf86cd799439022/remind-profile" &&
        init?.method === "POST"
      ) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            message: "Profile reminder email sent",
            profileReminderSentAt: "2026-12-18T21:56:00.000Z",
          }),
        });
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminDashboardPage />);

    const checkbox = (await screen.findByLabelText(
      "Notify user by email",
    )) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "All users" }));
    expect(await screen.findByText("bob@example.com")).toBeInTheDocument();
    expect(screen.getByText("Not notified")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Send Verified Email" }),
    );
    expect(await screen.findByText("Send verified email")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/users/507f1f77bcf86cd799439022/notify-verified",
        { method: "POST" },
      );
      expect(mockToast).toHaveBeenCalledWith(
        "Sent verified email to bob@example.com",
        "success",
      );
    });
    expect(
      await screen.findByRole("button", { name: "Resend Verified Email" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Request Profile Update" }),
    );
    expect(
      await screen.findByText("Request profile update"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/users/507f1f77bcf86cd799439022/remind-profile",
        { method: "POST" },
      );
      expect(mockToast).toHaveBeenCalledWith(
        "Sent profile update request to bob@example.com",
        "success",
      );
    });
    expect(
      await screen.findByRole("button", { name: "Resend Profile Reminder" }),
    ).toBeInTheDocument();
  });
});
