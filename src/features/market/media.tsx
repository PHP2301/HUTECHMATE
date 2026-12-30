"use client";
import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import { productTitle, type Product } from "./model";
import s from "./market.module.css";

export function Cover({ p, slot = 1 }: { p: Product; slot?: number }) {
  const i = p.illustration;
  if (p.photo_count)
    return (
      <Image
        width={640}
        height={440}
        unoptimized
        src={"/market/photo/" + p.id + "?slot=" + slot + "&v=" + p.photo_version}
        className="h-52 w-full rounded-xl bg-black/30 object-contain"
        alt={productTitle(p) + " · " + slot}
      />
    );
  if (i == null)
    return (
      <div className={s.art}>
        <Package size={44} />
        <span>Chợ sinh viên</span>
      </div>
    );
  const title = productTitle(p).replace("Tiếng Hàn Visang", "Tiếng Hàn").split(" • ");
  return (
    <div
      className={s.stage}
      style={{ backgroundColor: ["#56342f", "#21375c", "#552c42", "#174942", "#51462f", "#25374b"][i % 6] }}
    >
      <div className={s.book}>
        <div className={s.spine}>
          <b>{title[0]}</b>
          <span>
            {i < 8 ? "VISANG · " : ""}
            {title[1] || "Trí tuệ nhân tạo"}
          </span>
        </div>
        <div
          className={s.picture}
          style={{ backgroundPosition: ((i % 4) * 100) / 3 + "% " + (Math.floor(i / 4) * 100) / 3 + "%" }}
        />
      </div>
      <span className={s.caption}>Minh họa</span>
    </div>
  );
}
export function Gallery({ p }: { p: Product }) {
  const [slot, set] = useState(1);
  return (
    <div className="grid gap-3">
      <Cover p={p} slot={slot} />
      {p.photo_count > 1 && (
        <div className={s.row}>
          {Array.from({ length: p.photo_count }, (_, i) => (
            <button type="button" key={i} aria-pressed={i + 1 === slot} onClick={() => set(i + 1)}>
              Ảnh {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export async function compress(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error("format");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const q of [0.8, 0.6, 0.4, 0.25]) {
    const url = canvas.toDataURL("image/webp", q);
    if (url.startsWith("data:image/webp;") && url.length < 200000) return url.split(",")[1]!;
  }
  throw Error("size");
}
