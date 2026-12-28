"use client";
import { useState } from "react";
import s from "./market.module.css";
export function Share({ id, title }: { id: string; title: string }) {
  const [url, set] = useState(""),
    [msg, say] = useState("");
  async function share(native: boolean) {
    try {
      if (native && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      say(native ? "Đã chép liên kết. Dán vào Zalo để chia sẻ." : "Đã sao chép.");
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) say(url);
    }
  }
  return (
    <div className={s.market}>
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) set(location.origin + "/recruitment/" + id);
        }}
      >
        <summary>Chia sẻ</summary>
        <div className={s.row}>
          <a
            className={s.action}
            target="_blank"
            rel="noopener noreferrer"
            href={"https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url)}
          >
            Facebook
          </a>
          <button onClick={() => share(true)}>Zalo / Ứng dụng khác</button>
          <button onClick={() => share(false)}>Sao chép liên kết</button>
        </div>
        <small role="status">{msg}</small>
      </details>
    </div>
  );
}
const places = [
  "475A Điện Biên Phủ, TP.HCM",
  "31/36 Ung Văn Khiêm, TP.HCM",
  "HUTECH E1 Khu Công nghệ cao, TP.HCM",
];
export function CampusMap({ venue }: { venue?: string }) {
  const [place, set] = useState(venue || places[0]!),
    [open, toggle] = useState(false);
  const [fan, show] = useState(false);
  const page = "https://www.facebook.com/hutechuniversity";
  return (
    <div className={s.market}>
      <details onToggle={(e) => toggle(e.currentTarget.open)}>
        <summary>{venue ? "Bản đồ · " + venue : "Bản đồ HUTECH & Fanpage"}</summary>
        {open && (
          <>
            {!venue && (
              <select value={place} aria-label="Cơ sở" onChange={(e) => set(e.target.value)}>
                {places.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            )}
            <iframe
              referrerPolicy="no-referrer"
              title="Bản đồ địa điểm"
              className="h-64 w-full rounded-xl"
              src={"https://maps.google.com/maps?q=" + encodeURIComponent(place) + "&output=embed"}
            />
            <div className={s.row}>
              <a
                target="_blank"
                rel="noreferrer"
                className={s.action}
                href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place)}
              >
                Mở Google Maps
              </a>
              {!venue && (
                <>
                  <button onClick={() => show(!fan)}>{fan ? "Ẩn" : "Hiện"} Fanpage</button>
                  <a href={page} rel="noreferrer" target="_blank">
                    Facebook HUTECH ↗
                  </a>
                </>
              )}
            </div>
            {fan && (
              <iframe
                title="Fanpage HUTECH"
                className="h-80 w-full"
                src={
                  "https://www.facebook.com/plugins/page.php?tabs=timeline&adapt_container_width=true&href=" +
                  encodeURIComponent(page)
                }
              />
            )}
          </>
        )}
      </details>
    </div>
  );
}
