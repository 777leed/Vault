import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  choose,
  get,
  ingest,
  ingestFolder,
  init,
  notify,
  player,
  results,
  save,
  set,
  toggle,
  useVault,
} from "./store";
import { filesFromInput, pickFolder } from "./folder";
import { Details } from "./Details";
import { Timeline, Turntable } from "./Turntable";
import { RecordStack, drag, step } from "./RecordStack";
import { disc } from "./motion";
import { coverSizes, type Track } from "./storage";
import "./player.css";
import styles from "./Vault.module.css";

async function cover(file: File, point?: { x: number; y: number }) {
  const t = get().current;
  if (!t) return notify("Select a record first");
  try {
    await save(t, await coverSizes(file), point);
  } catch {
    notify("Could not save cover");
  }
}
function Title({ track, onOpen }: { track?: Track; onOpen: () => void }) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const cancelled = useRef(false);
  useEffect(() => {
    if (renaming) {
      input.current?.focus();
      input.current?.select();
    }
  }, [renaming]);
  useEffect(() => {
    clearTimeout(timer.current);
    cancelled.current = true;
    setRenaming(false);
  }, [track?.id]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function begin() {
    if (!track) return;
    clearTimeout(timer.current);
    cancelled.current = false;
    setDraft(track.name);
    setRenaming(true);
  }
  function finish() {
    if (cancelled.current) {
      cancelled.current = false;
      setRenaming(false);
      return;
    }
    const name = draft.trim();
    setRenaming(false);
    if (!track || !name || name === track.name) return;
    save(track, { name }).catch(() => notify("Could not rename track"));
  }
  if (renaming && track)
    return (
      <input
        ref={input}
        id="track"
        className={styles.title + " " + styles.editing}
        aria-label="Record title"
        value={draft}
        size={Math.max(8, Math.min(48, draft.length + 1))}
        maxLength={120}
        autoComplete="off"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
      />
    );
  return (
    <button
      className={styles.title}
      id="track"
      title={track ? "Double-click to rename" : undefined}
      onClick={(e) => {
        if (e.detail === 0) {
          onOpen();
          return;
        }
        clearTimeout(timer.current);
        timer.current = window.setTimeout(onOpen, 220);
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        begin();
      }}
      onKeyDown={(e) => {
        if (track && e.key === "F2") {
          e.preventDefault();
          begin();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        onOpen();
      }}
    >
      {track?.name || "Drop audio anywhere to add records"}
    </button>
  );
}
function App() {
  const {
    query,
    tracks,
    current: t,
    editing,
    notice,
    listening,
    loading,
    favorites,
  } = useVault();
  const list = useMemo(
    () => results(tracks, query, favorites),
    [tracks, query, favorites],
  );
  const song = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null),
    search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    document.body.classList.toggle("listening", listening);
  }, [listening]);
  useEffect(() => {
    if (folder.current)
      (
        folder.current as HTMLInputElement & { webkitdirectory: boolean }
      ).webkitdirectory = true;
    init();
    function over(e: DragEvent) {
      e.preventDefault();
      document.body.classList.toggle(
        "picture",
        !!drag.track ||
          Array.from(e.dataTransfer?.items || []).some((i) =>
            i.type.startsWith("image/"),
          ),
      );
      document.body.classList.add("drag");
    }
    function clear() {
      document.body.classList.remove("drag", "picture");
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) clear();
    }
    function drop(e: DragEvent) {
      e.preventDefault();
      clear();
      const point = { x: e.clientX, y: e.clientY },
        d = disc(),
        delta = Math.hypot(point.x - d.x, point.y - d.y);
      if (drag.track) {
        if (delta <= d.r * 1.15 && drag.track.id !== get().current?.id)
          choose(drag.track, true, { ...point, w: drag.width! });
        drag.track = undefined;
        return;
      }
      const files = Array.from(e.dataTransfer?.files || []);
      const image = files.find((f) => f.type.startsWith("image/"));
      if (image) {
        if (delta <= d.r) cover(image, point);
        else notify("Drop artwork on the disc");
      }
      const audio = files.filter((f) => !f.type.startsWith("image/"));
      if (audio.length) ingest(audio);
    }
    function keys(e: KeyboardEvent) {
      if (get().editing || e.ctrlKey || e.metaKey || e.altKey || e.repeat)
        return;
      if (e.key === "Escape") set({ listening: false });
      if (
        (e.target as Element).closest(
          "input,button,textarea,[role=slider],[role=button]",
        )
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        set({ listening: false });
        requestAnimationFrame(() => search.current?.focus());
      }
      if (e.key.toLowerCase() === "l") set({ listening: !get().listening });
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      }
    }
    const signal = new AbortController(),
      options = { signal: signal.signal };
    window.addEventListener("dragover", over, options);
    window.addEventListener("dragleave", leave, options);
    window.addEventListener("drop", drop, options);
    window.addEventListener("dragend", clear, options);
    window.addEventListener("keydown", keys, options);
    return () => signal.abort();
  }, []);
  function move(n: number) {
    if (!list.length) return;
    const i = list.findIndex((r) => r.id === t?.id);
    const next =
      i < 0
        ? n > 0
          ? 0
          : list.length - 1
        : (i + n + list.length) % list.length;
    if (list[next].id === t?.id) player.currentTime = 0;
    else choose(list[next]);
    document.getElementById("vault")!.scrollTop = next * step;
  }
  const details = () => (t ? set({ editing: t }) : song.current?.click());
  async function openFolder() {
    try {
      const files = await pickFolder(() => notify("Scanning folder…"));
      if (files) ingestFolder(files);
      else folder.current?.click();
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError")
        notify("Could not open that folder");
    }
  }
  return (
    <>
      {loading && (
        <div id="boot">
          <div id="loading" role="status" aria-live="polite">
            Loading tracks…
          </div>
        </div>
      )}
      <header>
        <b>Vault</b>
        <div className={styles.tools}>
          <button
            className="icon"
            title="Import audio"
            aria-label="Import audio"
            onClick={() => song.current?.click()}
          >
            <svg
              viewBox="0 0 20 20"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.7"
            >
              <path d="M3 10h14M10 3v14" />
            </svg>
          </button>
          <button
            className="icon"
            title="Import folder"
            aria-label="Import folder"
            onClick={openFolder}
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 5.5a1.5 1.5 0 0 1 1.5-1.5h4l1.6 2H16a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5Z" />
              <path d="M10 8.7v4.6M7.7 11h4.6" />
            </svg>
          </button>
          <button
            className="icon"
            title="Listening mode (L)"
            aria-label="Listening mode"
            onClick={() => set({ listening: true })}
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13" />
              <circle cx="10" cy="10" r="3" />
            </svg>
          </button>
          <button
            className="icon"
            aria-label="Show favorites"
            aria-pressed={favorites}
            onClick={() => set({ favorites: !favorites })}
          >
            {favorites ? "★" : "☆"}
          </button>
          <label>
            <input
              ref={search}
              id="search"
              aria-label="Search records"
              type="search"
              value={query}
              disabled={loading}
              placeholder={
                loading
                  ? "Search records"
                  : "Search " +
                    tracks.length +
                    " record" +
                    (tracks.length === 1 ? "" : "s")
              }
              onChange={(e) => set({ query: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && list[0]) choose(list[0]);
              }}
            />
          </label>
        </div>
      </header>
      {listening && (
        <button
          id="leave"
          className="icon"
          aria-label="Exit listening mode"
          onClick={() => set({ listening: false })}
        >
          ×
        </button>
      )}
      <RecordStack list={list} />
      <div id="notice" role="status">
        {notice}
      </div>
      <main>
        <div id="metadata">
          {t &&
            [
              t.tempo && t.tempo + " BPM",
              t.keyName,
              t.filename.split(".").pop()?.toUpperCase(),
              new Date(t.time).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            ]
              .filter(Boolean)
              .join(" · ")}
        </div>
        <Turntable />
        <input
          hidden
          id="song"
          type="file"
          ref={song}
          accept="audio/*"
          multiple
          onChange={(e) => {
            ingest(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <input
          hidden
          id="folder"
          type="file"
          ref={folder}
          multiple
          onChange={(e) => {
            ingestFolder(filesFromInput(e.target.files));
            e.target.value = "";
          }}
        />
        <input
          hidden
          id="photo"
          type="file"
          accept="image/*"
          onChange={(e) => {
            if (e.target.files?.[0]) cover(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <div id="caption">
          <Title track={t} onOpen={details} />
          {t && (
            <button
              className="icon"
              id="details"
              aria-label="Project details"
              onClick={details}
            >
              ⋯
            </button>
          )}
        </div>
        <Timeline move={move} />
      </main>
      {editing && <Details track={editing} key={editing.id} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
