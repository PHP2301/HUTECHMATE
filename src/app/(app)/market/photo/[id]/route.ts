import { createSupabaseServerClient } from "@/lib/supabase/server";
import sharp from "sharp";
import { z } from "zod";
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params,
    slot = Number(new URL(req.url).searchParams.get("slot"));
  const missing = () => new Response(null, { status: 404 });
  if (!z.uuid().safeParse(id).success || ![1, 2, 3, 4].includes(slot)) return missing();
  const db = await createSupabaseServerClient();
  const photo = await db?.rpc("market_photo", { item: id, slot });
  if (!photo?.data) return missing();
  try {
    const result = await sharp(Buffer.from(photo.data, "base64"), { limitInputPixels: 2000000 })
      .resize({ width: 900, withoutEnlargement: true })
      .webp()
      .toBuffer();
    return new Response(new Uint8Array(result), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
    });
  } catch {
    return missing();
  }
}
