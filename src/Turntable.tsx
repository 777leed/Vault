import { adjustVolume } from "./audio";
import { memo, useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import svg from "./deck.svg?raw";
import { get, set, player, toggle, toggleLoop, notify, useVault } from "./store";
import { surface } from "./motion";
import styles from "./Vault.module.css";
const artwork = { __html: svg };
export const Turntable = memo(function Turntable() {
  useLayoutEffect(() => {
    const node = (id: string) => document.getElementById(id)!;
    const arm = node("arm"),
      knob = node("volume"),
      play = node("switcher");
    surface();
    const pivot = { degrees: -9 };
    const rotation = gsap.quickTo(pivot, "degrees", {
      onUpdate: () => {
        arm.style.transform = "rotate(" + pivot.degrees + "deg)";
      },
      duration: 0.55,
      ease: "power2.out",
    });
    const sync = () => {
      const on = get().playing;
      document.body.classList.toggle("on", on);
      node("glyph").setAttribute(
        "d",
        on ? "M244 641v17h3v-17Z M255 641v17h3v-17Z" : "M244 640v18l14-9Z",
      );
      play.setAttribute("aria-label", on ? "Pause" : "Play");
      rotation(on ? 10 + 25 * (player.currentTime / player.duration || 0) : -9);
    };
    const volume = (n: number, show = true) => {
      n = Math.max(0, Math.min(100, Math.round(n)));
      adjustVolume(n / 100);
      set({ volume: n });
      knob.setAttribute("aria-valuenow", String(n));
      node("needle").setAttribute(
        "transform",
        "rotate(" + (n - 50) * 2.7 + " 813 627)",
      );
      if (show) notify("Volume " + n + "%");
    };
    volume(get().volume, false);
    let start = 0;
    knob.onpointerdown = (e) => {
      start = e.clientY + get().volume;
      knob.setPointerCapture(e.pointerId);
    };
    knob.onpointermove = (e) => {
      if (knob.hasPointerCapture(e.pointerId)) volume(start - e.clientY);
    };
    knob.onwheel = (e) => {
      e.preventDefault();
      volume(get().volume - Math.sign(e.deltaY) * 5);
    };
    knob.onkeydown = (e) => {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        volume(
          get().volume + (["ArrowUp", "ArrowRight"].includes(e.key) ? 5 : -5),
        );
      }
    };
    play.onclick = node("record").onclick = toggle;
    play.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    };
    node("record").oncontextmenu = (e) => {
      e.preventDefault();
      if (e.shiftKey) node("photo").click();
      else set({ editing: get().current });
    };
    sync();
    const unsub = useVault.subscribe((s, old) => {
      if (s.playing !== old.playing) sync();
    });
    player.addEventListener("timeupdate", sync);
    return () => {
      unsub();
      player.removeEventListener("timeupdate", sync);
      gsap.killTweensOf(pivot);
    };
  }, []);
  return <div className={styles.deck} dangerouslySetInnerHTML={artwork} />;
});
function time(n: number) {
  return Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
}
export function Timeline({ move }: { move: (n: number) => void }) {
  const [[pos, d], update] = useState([0, 0]);
  const loop = useVault((s) => s.loop);
  useEffect(() => {
    const sync = () =>
      update([
        player.currentTime,
        Number.isFinite(player.duration) ? player.duration : 0,
      ]);
    const events = ["timeupdate", "loadedmetadata", "emptied"];
    events.forEach((e) => player.addEventListener(e, sync));
    sync();
    return () => events.forEach((e) => player.removeEventListener(e, sync));
  }, []);
  if (!d) return null;
  return (
    <div id="timeline">
      <button
        className="icon"
        aria-label="Previous record"
        onClick={() => move(-1)}
      >
        <svg viewBox="0 0 16 16">
          <path d="M2 2h2v12H2zM14 2L5 8l9 6Z" />
        </svg>
      </button>
      <time>{time(pos)}</time>
      <input
        id="seek"
        type="range"
        aria-label="Playback position"
        min="0"
        max={d}
        value={pos}
        step=".1"
        style={{ "--pct": (100 * pos) / d + "%" } as CSSProperties}
        onChange={(e) => {
          player.currentTime = +e.target.value;
          update([player.currentTime, d]);
        }}
      />
      <time>{time(d)}</time>
      <button className="icon" aria-label="Next record" onClick={() => move(1)}>
        <svg viewBox="0 0 16 16">
          <path d="M12 2h2v12h-2zM2 2l9 6-9 6Z" />
        </svg>
      </button>
      <button
        className="icon"
        title="Loop track"
        aria-label="Loop track"
        aria-pressed={loop}
        onClick={toggleLoop}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H12m0 0L9.8 1.8M12 4 9.8 6.2" />
          <path d="M13 9.5A2.5 2.5 0 0 1 10.5 12H4m0 0 2.2 2.2M4 12l2.2-2.2" />
        </svg>
      </button>
    </div>
  );
}
