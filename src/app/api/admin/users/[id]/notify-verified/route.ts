import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-helpers";
import { isValidObjectId } from "@/lib/validation";
import { sendAccountVerifiedEmail } from "@/lib/email";
import { getUserById, setVerifiedEmailNotifiedAt } from "@/lib/models/User";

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

    if (!target.emailVerified) {
      return NextResponse.json(
        { error: "User email is not verified yet" },
        { status: 400 },
      );
    }

    try {
      await sendAccountVerifiedEmail(target.email, target.name);
    } catch (emailError) {
      console.error("Failed to send verified email notification:", emailError);
      return NextResponse.json(
        { error: "Failed to send verified email notification" },
        { status: 502 },
      );
    }

    const notifiedAt = await setVerifiedEmailNotifiedAt(id);

    return NextResponse.json(
      {
        message: "Verified email notification sent",
        verifiedEmailNotifiedAt: notifiedAt.toISOString(),
        user: {
          id: target._id,
          email: target.email,
          name: target.name,
          emailVerified: true,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Notify verified user error:", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 },
    );
  }
}
