import { NextResponse, type NextRequest } from "next/server";
import { uploadMessages, type UploadResult } from "@/lib/media";
import { uploadMedia } from "@/server/dal/media";
import { getSession } from "@/server/session";

/** Accepts one file (multipart form: kind, target, file). Everything is checked again in the data layer. */
export async function POST(request: NextRequest) {
  // Only our own pages may upload. Browsers always send Origin on a form post.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    return NextResponse.json({ result: "not-allowed", message: uploadMessages["not-allowed"] }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ result: "invalid", message: uploadMessages.invalid }, { status: 400 });
  }

  const result: UploadResult = await uploadMedia(await getSession(), form.get("kind"), form.get("target"), form.get("file"));
  if (result === "done") return NextResponse.json({ result });
  const status = result === "signed-out" ? 401 : result === "not-allowed" ? 403 : result === "storage-failed" ? 502 : 400;
  return NextResponse.json({ result, message: uploadMessages[result] }, { status });
}
