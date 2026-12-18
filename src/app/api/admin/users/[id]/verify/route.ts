import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-helpers";
import { isValidObjectId } from "@/lib/validation";
import { sendAccountVerifiedEmail } from "@/lib/email";
import {
  clearVerificationToken,
  getUserById,
  setVerifiedEmailNotifiedAt,
  updateUserEmailVerified,
} from "@/lib/models/User";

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

    const body = (await request.json().catch(() => ({}))) as {
      notifyUser?: unknown;
    };
    const notifyUser = body?.notifyUser === true;

    const target = await getUserById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.emailVerified) {
      return NextResponse.json(
        {
          message: "User email is already verified",
          notified: false,
          user: {
            id: target._id,
            email: target.email,
            name: target.name,
            emailVerified: true,
          },
        },
        { status: 200 },
      );
    }

    await updateUserEmailVerified(id, true);
    await clearVerificationToken(id);

    let notified = false;
    let verifiedEmailNotifiedAt: string | null = null;
    let notificationError: string | undefined;

    if (notifyUser) {
      try {
        await sendAccountVerifiedEmail(target.email, target.name);
        const notifiedAt = await setVerifiedEmailNotifiedAt(id);
        notified = true;
        verifiedEmailNotifiedAt = notifiedAt.toISOString();
      } catch (emailError) {
        console.error(
          "Failed to send account verified notification email:",
          emailError,
        );
        notificationError =
          "User verified, but notification email could not be sent.";
      }
    }

    return NextResponse.json(
      {
        message: "User email verified",
        notified,
        verifiedEmailNotifiedAt,
        ...(notificationError ? { notificationError } : {}),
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
    console.error("Failed to verify user email:", error);
    return NextResponse.json(
      { error: "Failed to verify user email" },
      { status: 500 },
    );
  }
}
