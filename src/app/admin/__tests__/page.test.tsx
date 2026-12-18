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
  });
});
