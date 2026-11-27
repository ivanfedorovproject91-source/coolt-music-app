import { audit } from "@/server/audit";
import { adminRoute, HttpError, json } from "@/server/http";
import { LIMITS, storeUpload, type UploadKind } from "@/server/uploads";

export const runtime = "nodejs";

export const POST = adminRoute(async (request, admin) => {
  // Reject oversized bodies before buffering them.
  const length = Number(request.headers.get("content-length"));
  if (!length) throw new HttpError(411, "Не указан размер файла");
  if (length > LIMITS.audio + 100_000) throw new HttpError(413, "Файл слишком большой");
  const form = await request.formData().catch(() => { throw new HttpError(400, "Некорректная форма"); });
  const file = form.get("file");
  const kind = form.get("kind");
  if (!(file instanceof File) || !["cover", "photo", "preview"].includes(String(kind))) throw new HttpError(422, "Выберите файл");
  const result = await storeUpload(kind as UploadKind, Buffer.from(await file.arrayBuffer()));
  await audit(admin.email, "file.uploaded", "File", result.key, { size: file.size });
  return json(result, 201);
});
