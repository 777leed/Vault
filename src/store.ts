import { create } from "zustand";
import { clean, score } from "./search";
import {
  importFile,
  loadLibrary,
  readFile,
  removeTrack,
  updateTrack,
  type Track,
} from "./storage";
import {
  discArtwork,
  mountDisc,
  snapDisc,
  replaceCover,
} from "./motion";
import { player, unlockAudio } from "./audio";
export { player };
type State = {
  tracks: Track[];
  current?: Track;
  loading: boolean;
  playing: boolean;
  loop: boolean;
  volume: number;
  query: string;
  favorites: boolean;
  listening: boolean;
  notice: string;
  editing?: Track;
};
export const useVault = create<State>(() => ({
  tracks: [],
  loading: true,
  playing: false,
  loop: false,
  query: "",
  volume: 75,
  favorites: false,
  listening: false,
  notice: "",
}));
export const { getState: get, setState: set } = useVault;
let timer: number;
export function notify(notice: string) {
  set({ notice });
  clearTimeout(timer);
  timer = window.setTimeout(() => set({ notice: "" }), 2400);
}
export function results(tracks: Track[], query: string, favorites: boolean) {
  const q = clean(query);
  const pool = favorites ? tracks.filter((r) => r.favorite) : tracks;
  return q
    ? pool
        .map((r) => ({
          r,
          n: Math.max(score(r.name, q), score(r.tags || "", q)),
        }))
        .filter((x) => x.n)
        .sort((a, b) => b.n - a.n)
        .map((x) => x.r)
    : pool;
}
player.onplaying = () => set({ playing: true });
player.onpause = player.onended = () => set({ playing: false });
player.onerror = () => notify("This audio format could not be played");
let request = 0;
export function toggleLoop() {
  const loop = !get().loop;
  player.loop = loop;
  set({ loop });
}
export async function toggle() {
  if (!get().current) {
    document.getElementById("song")?.click();
    return;
  }
  if (!player.paused) {
    player.pause();
    return;
  }
  unlockAudio();
  try {
    await player.play();
  } catch (e) {
    if ((e as Error).name !== "AbortError")
      notify("Unable to play this record");
  }
}
export async function choose(
  t: Track,
  start = true,
  drop?: { x: number; y: number; w: number },
) {
  const token = ++request;
  if (get().current?.id === t.id) return start ? toggle() : undefined;
  try {
    const [file] = await Promise.all([
      readFile(t),
      discArtwork(t.cover || t.thumb),
    ]);
    if (request !== token) return;
    player.pause();
    URL.revokeObjectURL(player.src);
    player.src = URL.createObjectURL(file);
    set({ current: t, playing: false });
    await mountDisc(t, drop, start);
    if (request !== token) return;
    if (start) await toggle();
  } catch {
    notify("Could not open the audio file");
  }
}
let ready: Promise<void>;
export function init() {
  return (ready ??= (async () => {
    try {
      const tracks = await loadLibrary();
      set({ tracks });
      if (tracks.length) await choose(tracks[0], false);
      else await mountDisc(undefined, undefined, false);
    } catch {
      notify("Storage unavailable. Check browser permissions.");
    } finally {
      // Let the first painted frame include the already-decoded artwork.
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      set({ loading: false });
    }
  })());
}
let queue = Promise.resolve();
export function ingest(files: File[]) {
  queue = queue.then(async () => {
    await init();
    for (const file of files) {
      if (
        !file.type.startsWith("audio/") &&
        !/\.(wav|mp3|ogg|opus|aiff?|flac|m4a|aac)$/i.test(file.name)
      ) {
        notify("Choose an audio file");
        continue;
      }
      try {
        const t = await importFile(file);
        if (!t) {
          notify("Duplicate skipped");
          continue;
        }
        set((s) => ({ tracks: [t, ...s.tracks], favorites: false, query: "" }));
        if (!get().current) await choose(t, false);
        document.getElementById("vault")?.scrollTo(0, 0);
      } catch {
        notify("Import failed. Check available storage.");
      }
    }
  });
  return queue;
}
export function ingestFolder(files: File[]) {
  queue = queue.then(async () => {
    await init();
    const total = files.length;
    if (!total) {
      notify("No audio tracks found in that folder");
      return;
    }
    let added = 0,
      duplicates = 0,
      failed = 0;
    for (let i = 0; i < total; i++) {
      if (i === 0 || i % 10 === 0) notify(`Importing ${i + 1} of ${total}…`);
      try {
        const t = await importFile(files[i]);
        if (!t) {
          duplicates++;
          continue;
        }
        added++;
        set((s) => ({ tracks: [t, ...s.tracks], favorites: false, query: "" }));
        if (!get().current) await choose(t, false);
      } catch {
        failed++;
      }
    }
    if (added) document.getElementById("vault")?.scrollTo(0, 0);
    const summary = added
      ? `Added ${added} track${added === 1 ? "" : "s"}`
      : "No new tracks added";
    const notes = [
      duplicates && `${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped`,
      failed && `${failed} failed`,
    ].filter(Boolean);
    notify(notes.length ? `${summary} · ${notes.join(" · ")}` : summary);
  });
  return queue;
}
export async function save(
  t: Track,
  patch: Partial<Track>,
  point?: { x: number; y: number },
) {
  const record = { ...get().tracks.find((r) => r.id === t.id)!, ...patch };
  await updateTrack(record);
  set((s) => ({
    tracks: s.tracks.map((r) => (r.id === t.id ? record : r)),
    current: s.current?.id === t.id ? record : s.current,
  }));
  if (patch.cover && get().current?.id === t.id)
    await replaceCover(record, point?.x, point?.y);
}
export async function discard(t: Track) {
  await removeTrack(t);
  ++request;
  await snapDisc(t);
  const tracks = get().tracks.filter((r) => r.id !== t.id);
  set({ tracks, editing: undefined });
  if (get().current?.id === t.id) {
    player.pause();
    URL.revokeObjectURL(player.src);
    player.removeAttribute("src");
    player.load();
    set({ current: undefined, playing: false });
    if (tracks.length) await choose(tracks[0], false);
    else await mountDisc(undefined, undefined, false);
  }
  notify("Removed from Vault");
}
