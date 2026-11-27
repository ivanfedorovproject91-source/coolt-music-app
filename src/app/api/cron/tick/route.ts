import { secretEquals } from "@/server/crypto";
import { env } from "@/server/env";
import { errorResponse, HttpError, json } from "@/server/http";
import { tick } from "@/server/tick";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!secretEquals(token, env.cronSecret)) throw new HttpError(401, "Unauthorized");
    return json(await tick());
  } catch (error) {
    return errorResponse(error);
  }
}
export const GET = handle;
export const POST = handle;
