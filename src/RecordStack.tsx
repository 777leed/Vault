import {
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  type CSSProperties,
} from "react";
import { choose, set, useVault } from "./store";
import type { Track } from "./storage";
import { dragPreview } from "./motion";
import styles from "./Vault.module.css";
export const step = 126;
export const drag: { track?: Track; width?: number } = {};
function pose(d: number, h: number, w: number) {
  const back = Math.max(0, d),
    out = Math.max(0, -d);
  const gap = Math.min(52, Math.max(37, (h - w - 30) / 3));
  const y = h - w - 19 - gap * back + (w + 26) * out;
  return {
    y,
    depth: -112 * back + out * 90,
    tilt: -4 - 6 * Math.min(4, back) + out * 16,
    opacity: Math.min(
      1,
      Math.max(0, (y + 15) / 35),
      Math.max(0, 1 - out * out),
    ),
  };
}
export function RecordStack({ list }: { list: Track[] }) {
  const ref = useRef<HTMLElement>(null);
  const { tracks, query, favorites, current, loading } = useVault();
  const [size, resize] = useState([0, 0]);
  const [offset, scroll] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() =>
      resize([el.clientWidth, el.clientHeight]),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0;
    scroll(0);
  }, [query, favorites]);
  const [width, h] = size,
    w = Math.min(width * 0.76, h * 0.64);
  const raw = Math.min(list.length - 1, Math.max(0, offset / step));
  const cursor = matchMedia("(prefers-reduced-motion:reduce)").matches
    ? Math.round(raw)
    : raw;
  const first = Math.floor(cursor);
  const stops = useMemo(
    () =>
      list.map((t, i) => (
        <div key={t.id} className={styles.stop} style={{ top: i * step }} />
      )),
    [list],
  );
  const catalog = useMemo(
    () => new Map(tracks.map((t, i) => [t.id, tracks.length - i])),
    [tracks],
  );
  useLayoutEffect(() => {
    const labels =
      ref.current!.querySelectorAll<HTMLSpanElement>("button span");
    let extra = 0;
    for (const label of labels) {
      const b = label.parentElement!,
        front = b.classList.contains("front");
      if (label.dataset.fit !== w + "-" + front) {
        let px = front ? w * 0.11 : Math.min(18, w * 0.069);
        label.style.fontSize = px + "px";
        while (
          label.offsetHeight > (front ? w * 0.8 : Math.max(25, w * 0.126)) &&
          px > (front ? 6 : 10)
        )
          label.style.fontSize = --px + "px";
        label.dataset.fit = w + "-" + front;
        label.dataset.extra = String(
          front ? 0 : Math.max(0, label.offsetHeight + w * 0.04 + 5 - 37),
        );
      }
      extra += Number(label.dataset.extra);
      b.style.marginTop = -extra + "px";
    }
  }, [w, cursor, list]);
  return (
    <aside
      ref={ref}
      id="vault"
      aria-busy={loading}
      tabIndex={0}
      aria-label="Records"
      onScroll={(e) => scroll(e.currentTarget.scrollTop)}
      onKeyDown={(e) => {
        const i = (
          {
            ArrowUp: Math.round(cursor) - 1,
            ArrowDown: Math.round(cursor) + 1,
            Home: 0,
            End: list.length - 1,
          } as Record<string, number>
        )[e.key];
        if (i !== undefined) {
          e.preventDefault();
          e.currentTarget.scrollTo({ top: i * step, behavior: "smooth" });
        }
      }}
    >
      {!list.length ? (
        query || favorites ? (
          "No matching records"
        ) : null
      ) : (
        <div style={{ height: h + step * (list.length - 1) }}>
          <section style={{ height: h }}>
            {list.slice(first, first + 9).map((t, j) => {
              const i = j + first,
                p = pose(i - cursor, h, w),
                front = i === Math.round(cursor);
              const style = {
                width: w,
                left: (width - w) * 0.46,
                zIndex: list.length - i,
                opacity: p.opacity,
                pointerEvents: p.opacity < 0.25 ? "none" : "auto",
                transform:
                  "translateY(" +
                  p.y +
                  "px) perspective(740px) translateZ(" +
                  p.depth +
                  "px) rotateX(" +
                  p.tilt +
                  "deg)",
                "--shine":
                  Math.max(0, Math.min(100, 42 + (cursor - i) * 24)) + "%",
              } as CSSProperties;
              return (
                <button
                  key={t.id}
                  data-id={t.id}
                  tabIndex={front ? 0 : -1}
                  className={[
                    "item",
                    front && "front",
                    query && "hit",
                    current?.id === t.id && "selected",
                    t.favorite && "starred",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={style}
                  title={t.filename}
                  draggable
                  onDragStart={(e) => {
                    drag.track = t;
                    drag.width = dragPreview(
                      e,
                      t,
                      e.currentTarget.querySelector("img")!,
                    );
                    e.dataTransfer.setData("text/plain", t.name);
                  }}
                  onDragEnd={() => {
                    drag.track = undefined;
                    document.body.classList.remove("picture");
                  }}
                  onClick={() => choose(t)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    set({ editing: t });
                  }}
                >
                  {current?.id !== t.id && <i />}
                  <img src={t.thumb} draggable={false} alt="" />
                  <span
                    data-catalog={
                      "VAULT / " + String(catalog.get(t.id)).padStart(3, "0")
                    }
                  >
                    {t.name}
                  </span>
                </button>
              );
            })}
          </section>
          {stops}
        </div>
      )}
    </aside>
  );
}
