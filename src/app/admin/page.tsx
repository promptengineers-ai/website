"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import TopNavBar from "@/components/nav/TopNavBar";
import Loading from "@/components/loaders/Loading";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

interface AdminUserProfileSummary {
  isPublic: boolean;
  seeking: string;
  chapters: string[];
  linksCount: number;
  hasBackground: boolean;
  hasProfileDetails: boolean;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  createdAt: string;
  verifiedEmailNotifiedAt?: string | null;
  profileReminderSentAt?: string | null;
  profile?: AdminUserProfileSummary | null;
}

type UserFilter = "unverified" | "all";
type PendingAction =
  | { kind: "verify"; user: AdminUser }
  | { kind: "notify"; user: AdminUser }
  | { kind: "remind-profile"; user: AdminUser };

const NOTIFY_STORAGE_KEY = "pe-admin:notify-user-on-verify";

function readStoredNotifyPreference(): boolean {
  try {
    return window.localStorage.getItem(NOTIFY_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeStoredNotifyPreference(value: boolean): void {
  try {
    window.localStorage.setItem(NOTIFY_STORAGE_KEY, value ? "true" : "false");
  } catch {
    return;
  }
}

function formatJoinedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, status } = useAuth();
  const { toast } = useToast();

  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [filter, setFilter] = useState<UserFilter>("unverified");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifyUser, setNotifyUser] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    setNotifyUser(readStoredNotifyPreference());
  }, []);

  const handleToggleNotifyUser = (checked: boolean) => {
    setNotifyUser(checked);
    writeStoredNotifyPreference(checked);
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?from=/admin");
      return;
    }
    if (status !== "authenticated" || !user) return;

    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const admin = Boolean(data.user?.isAdmin);
        setIsAdmin(admin);
        setCheckingAccess(false);
        if (!admin) {
          router.push("/profile");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCheckingAccess(false);
        router.push("/login?from=/admin");
      });

    return () => {
      cancelled = true;
    };
  }, [status, user, router]);

  const fetchUsers = useCallback(
    async (activeFilter: UserFilter) => {
      setLoadingUsers(true);
      setErrorMessage(null);
      try {
        const response = await fetch(
          `/api/admin/users?filter=${activeFilter}&_t=${Date.now()}`,
          { cache: "no-store" },
        );
        if (response.status === 401) {
          router.push("/login?from=/admin");
          return;
        }
        if (response.status === 403) {
          router.push("/profile");
          return;
        }
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || "Failed to load users");
        }
        const data = await response.json();
        setUsers(Array.isArray(data.users) ? data.users : []);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to load users";
        setErrorMessage(message);
      } finally {
        setLoadingUsers(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (isAdmin) {
      void fetchUsers(filter);
    }
  }, [isAdmin, filter, fetchUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const unverifiedCount = useMemo(
    () => users.filter((item) => !item.emailVerified).length,
    [users],
  );

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    const target = action.user;
    setPendingAction(null);
    setBusyUserId(target.id);

    try {
      if (action.kind === "verify") {
        const shouldNotify = notifyUser;
        const response = await fetch(`/api/admin/users/${target.id}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notifyUser: shouldNotify }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error || "Failed to verify user email");
        }
        if (shouldNotify) {
          if (body.notified) {
            toast(
              `Verified ${target.email} and sent notification email`,
              "success",
            );
          } else {
            toast(
              `Verified ${target.email} (notification email could not be sent)`,
              "info",
            );
          }
        } else {
          toast(`Verified ${target.email}`, "success");
        }
        setUsers((prev) =>
          filter === "unverified"
            ? prev.filter((item) => item.id !== target.id)
            : prev.map((item) =>
                item.id === target.id
                  ? {
                      ...item,
                      emailVerified: true,
                      verifiedEmailNotifiedAt:
                        body.verifiedEmailNotifiedAt ??
                        item.verifiedEmailNotifiedAt ??
                        null,
                    }
                  : item,
              ),
        );
      } else if (action.kind === "notify") {
        const response = await fetch(
          `/api/admin/users/${target.id}/notify-verified`,
          { method: "POST" },
        );
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error || "Failed to send verified email");
        }
        toast(`Sent verified email to ${target.email}`, "success");
        setUsers((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  verifiedEmailNotifiedAt:
                    body.verifiedEmailNotifiedAt ?? new Date().toISOString(),
                }
              : item,
          ),
        );
      } else {
        const response = await fetch(
          `/api/admin/users/${target.id}/remind-profile`,
          { method: "POST" },
        );
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error || "Failed to send profile reminder");
        }
        toast(`Sent profile update request to ${target.email}`, "success");
        setUsers((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  profileReminderSentAt:
                    body.profileReminderSentAt ?? new Date().toISOString(),
                }
              : item,
          ),
        );
      }
    } catch (error) {
      const fallback =
        action.kind === "verify"
          ? "Failed to verify user email"
          : action.kind === "notify"
            ? "Failed to send verified email"
            : "Failed to send profile reminder";
      const message = error instanceof Error ? error.message : fallback;
      toast(message, "error");
    } finally {
      setBusyUserId(null);
    }
  };

  if (status === "loading" || checkingAccess || !isAdmin) {
    return (
      <div className="min-h-screen bg-black text-white">
        <TopNavBar />
        <div className="flex min-h-screen items-center justify-center">
          <Loading />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <TopNavBar />
      <main className="container mx-auto max-w-5xl px-4 pb-16 pt-28">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              Review and manually verify member email addresses.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-yellow-700/60 bg-yellow-900/30 px-3 py-1 text-xs font-medium text-yellow-200">
              {unverifiedCount} unverified
            </span>
            <button
              type="button"
              onClick={() => void fetchUsers(filter)}
              disabled={loadingUsers}
              className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm font-medium text-gray-200 transition-colors hover:bg-gray-800 disabled:opacity-50"
            >
              {loadingUsers ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-lg border border-gray-800 bg-gray-900 p-1">
            <button
              type="button"
              onClick={() => setFilter("unverified")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === "unverified"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Unverified only
            </button>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === "all"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              All users
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-xs font-medium text-gray-200">
              <input
                type="checkbox"
                checked={notifyUser}
                onChange={(event) =>
                  handleToggleNotifyUser(event.target.checked)
                }
                className="h-4 w-4 rounded border-gray-600 bg-gray-800 text-blue-600 focus:ring-blue-500"
              />
              <span>Notify user by email</span>
            </label>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users"
              className="w-full rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none sm:w-72"
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-800 bg-red-950/60 px-4 py-3 text-sm text-red-200"
          >
            {errorMessage}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
          {loadingUsers && users.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <Loading />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-gray-400">
              {searchQuery.trim()
                ? "No users match your search."
                : filter === "unverified"
                  ? "All users have verified email addresses."
                  : "No users found."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-800 bg-gray-900/60 text-xs uppercase tracking-wider text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Profile</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Joined</th>
                    <th className="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/80">
                  {filteredUsers.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-gray-900/40"
                    >
                      <td className="px-4 py-3 font-medium text-white">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-gray-300">{item.email}</td>
                      <td className="px-4 py-3">
                        {item.profile ? (
                          <div className="flex flex-col items-start gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${
                                  item.profile.hasProfileDetails
                                    ? "border-blue-800 bg-blue-950/60 text-blue-300"
                                    : "border-gray-700 bg-gray-900 text-gray-400"
                                }`}
                              >
                                {item.profile.hasProfileDetails
                                  ? "Filled"
                                  : "Empty"}
                              </span>
                              <Link
                                href={`/members/${item.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-medium text-blue-400 underline hover:text-blue-300"
                              >
                                View Profile
                              </Link>
                            </div>
                            {!item.profile.hasProfileDetails &&
                              item.profileReminderSentAt && (
                                <span className="text-[11px] text-gray-400">
                                  Reminded{" "}
                                  {formatJoinedDate(item.profileReminderSentAt)}
                                </span>
                              )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {item.emailVerified ? (
                          <div className="flex flex-col items-start gap-1">
                            <span className="inline-flex rounded-full border border-green-800 bg-green-950/60 px-2.5 py-0.5 text-xs font-medium text-green-300">
                              Verified
                            </span>
                            <span className="text-[11px] text-gray-400">
                              {item.verifiedEmailNotifiedAt
                                ? `Notified ${formatJoinedDate(item.verifiedEmailNotifiedAt)}`
                                : "Not notified"}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex rounded-full border border-yellow-800 bg-yellow-950/60 px-2.5 py-0.5 text-xs font-medium text-yellow-300">
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-400">
                        {formatJoinedDate(item.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {(!item.profile ||
                            !item.profile.hasProfileDetails) && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  kind: "remind-profile",
                                  user: item,
                                })
                              }
                              disabled={busyUserId === item.id}
                              className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-gray-800 disabled:opacity-50"
                            >
                              {busyUserId === item.id
                                ? "Sending..."
                                : item.profileReminderSentAt
                                  ? "Resend Profile Reminder"
                                  : "Request Profile Update"}
                            </button>
                          )}
                          {item.emailVerified ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({ kind: "notify", user: item })
                              }
                              disabled={busyUserId === item.id}
                              className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-gray-800 disabled:opacity-50"
                            >
                              {busyUserId === item.id
                                ? "Sending..."
                                : item.verifiedEmailNotifiedAt
                                  ? "Resend Verified Email"
                                  : "Send Verified Email"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({ kind: "verify", user: item })
                              }
                              disabled={busyUserId === item.id}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                            >
                              {busyUserId === item.id
                                ? "Verifying..."
                                : "Verify Email"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction?.kind === "notify"
            ? "Send verified email"
            : pendingAction?.kind === "remind-profile"
              ? "Request profile update"
              : "Verify user email"
        }
        message={
          pendingAction
            ? pendingAction.kind === "notify"
              ? `Send an account-verified notification email to ${pendingAction.user.name} (${pendingAction.user.email})?`
              : pendingAction.kind === "remind-profile"
                ? `Send an email to ${pendingAction.user.name} (${pendingAction.user.email}) asking them to complete their profile?`
                : notifyUser
                  ? `Mark ${pendingAction.user.name} (${pendingAction.user.email}) as email verified and send them a confirmation email?`
                  : `Mark ${pendingAction.user.name} (${pendingAction.user.email}) as email verified so they can sign in immediately?`
            : ""
        }
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
