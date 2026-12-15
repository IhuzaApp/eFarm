import { NextResponse, type NextRequest } from "next/server";
import { openMedia } from "@/server/dal/media";
import { getSession } from "@/server/session";

/** Streams one stored file, but only to a viewer who is allowed to see it. Anyone else gets a plain 404. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const file = await openMedia(await getSession(), id);
  if (!file) return new NextResponse("Not found", { status: 404 });

  const safeName = file.name.replace(/[^\w. -]/g, "_");
  return new NextResponse(file.body, {
    headers: {
      "content-type": file.type,
      "content-disposition": `inline; filename="${safeName}"`,
      "x-content-type-options": "nosniff",
      "cache-control": file.isPublic ? "public, max-age=300" : "private, max-age=60",
    },
  });
}
