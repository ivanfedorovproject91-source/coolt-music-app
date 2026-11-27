import "server-only";
import { db } from "@/server/db";

export async function editorOptions() {
  const [artists, genres] = await Promise.all([
    db.artist.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.genre.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { artists, genres };
}
