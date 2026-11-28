import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await db.user.findUnique({
    where: { id: user.id },
    select: {
      email: true,
      name: true,
      role: true,
      createdAt: true,
      emailVerifiedAt: true,
      profile: true,
      connection: true,
      courses: true,
      tasks: true,
      transcripts: { select: { filename: true, size: true, status: true, createdAt: true } },
      // Metadata and the explanation only; the files themselves stay private.
      chatDocuments: { select: { filename: true, mimeType: true, size: true, status: true, analysis: true, isDemo: true, createdAt: true } },
      conversations: { include: { messages: { select: { role: true, content: true, createdAt: true } } } },
    },
  });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="austriastart-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
