import { handlePresignUpload } from "@/lib/presign-upload";
import { uploadRateLimitResponse } from "@/lib/abuse-http";
import { requireUploadApiUser } from "@/lib/server-upload";

export const runtime = "nodejs";

/** Bearer-token alias of POST /api/uploads/presign. Mobile skips Clerk middleware. */
export async function POST(request: Request) {
  const user = await requireUploadApiUser();
  const limited = uploadRateLimitResponse(request, user?.appUserId);
  if (limited) {
    return limited;
  }
  return handlePresignUpload(request);
}
