import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET(request: NextRequest, ctx: RouteContext<"/verify/[token]">) {
  const { token } = await ctx.params;
  const record = await db.emailToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.usedAt || record.expiresAt < new Date() || record.purpose !== "VERIFY_EMAIL") {
    return NextResponse.redirect(new URL("/verify?error=invalid", request.url));
  }
  await db.$transaction([
    db.emailToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date(), universityEmailVerified: true } }),
  ]);
  await audit(record.userId, "EMAIL_VERIFIED", "User", record.userId);
  return NextResponse.redirect(new URL("/onboarding", request.url));
}
