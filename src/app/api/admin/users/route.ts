import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-helpers";
import { listUsersForAdmin } from "@/lib/models/User";
import { getProfilesByUserIds } from "@/lib/models/Profile";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const filterParam = request.nextUrl.searchParams.get("filter");
    const filter = filterParam === "all" ? "all" : "unverified";
    const users = await listUsersForAdmin(filter);
    const profiles = await getProfilesByUserIds(users.map((u) => u.id));

    const enrichedUsers = users.map((user) => {
      const profile = profiles.get(user.id);
      const linksCount = profile?.links
        ? Object.values(profile.links).filter((v) => Boolean(v?.trim())).length
        : 0;
      const hasBackground = Boolean(
        profile?.background?.replace(/<[^>]*>/g, "").trim(),
      );
      const hasChapters = Boolean(profile?.chapters?.length);
      const hasAvatar = Boolean(profile?.avatarUrl?.trim());
      const hasProfileDetails =
        hasBackground || linksCount > 0 || hasChapters || hasAvatar;

      return {
        ...user,
        profile: profile
          ? {
              isPublic: profile.isPublic,
              seeking: profile.seeking,
              chapters: profile.chapters || [],
              linksCount,
              hasBackground,
              hasProfileDetails,
            }
          : null,
      };
    });

    return NextResponse.json(
      { users: enrichedUsers },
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
