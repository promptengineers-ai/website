import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-helpers";
import { isValidObjectId } from "@/lib/validation";
import { sendProfileReminderEmail } from "@/lib/email";
import { getUserById, setProfileReminderSentAt } from "@/lib/models/User";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const { id } = params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const target = await getUserById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    try {
      await sendProfileReminderEmail(target.email, target.name);
    } catch (emailError) {
      console.error("Failed to send profile reminder email:", emailError);
      return NextResponse.json(
        { error: "Failed to send profile reminder email" },
        { status: 502 },
      );
    }

    const remindedAt = await setProfileReminderSentAt(id);

    return NextResponse.json(
      {
        message: "Profile reminder email sent",
        profileReminderSentAt: remindedAt.toISOString(),
        user: {
          id: target._id,
          email: target.email,
          name: target.name,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Send profile reminder error:", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 },
    );
  }
}
