import Dexie, { type Table } from "dexie";
import { hash, pretty } from "./search";
import { artwork } from "./motion";
export interface Track {
  id: string;
  name: string;
  filename: string;
  type: string;
  size: number;
  time: number;
  cover: string;
  thumb: string;
  favorite: boolean;
  notes: string;
  tags: string;
  tempo: string;
  keyName: string;
  path?: string;
  legacy?: string;
}
type Legacy = Partial<Track> & { file: File; hash?: string };
const db = new Dexie("vault-v2");
db.version(1).stores({ tracks: "id,time", audio: "", imported: "" });
const tracks: Table<Track, string> = db.table("tracks");
const audio: Table<File, string> = db.table("audio");
const imported: Table<boolean, string> = db.table("imported");
const legacy = new Dexie("groove-vault");
async function folder() {
  return (await navigator.storage.getDirectory()).getDirectoryHandle(
    "vault-audio",
    { create: true },
  );
}
export async function coverSizes(file: Blob) {
  const bmp = await createImageBitmap(file);
  try {
    const size = Math.min(bmp.width, bmp.height);
    const resize = (width: number) => {
      const c = document.createElement("canvas");
      c.width = c.height = width;
      c.getContext("2d")!.drawImage(
        bmp,
        (bmp.width - size) / 2,
        (bmp.height - size) / 2,
        size,
        size,
        0,
        0,
        width,
        width,
      );
      return c.toDataURL("image/jpeg", 0.91);
    };
    return {
      cover: resize(Math.min(1280, size)),
      thumb: resize(Math.min(320, size)),
    };
  } finally {
    bmp.close();
  }
}
function base(file: File, id: string): Track {
  const name = pretty(file.name.replace(/\.[^.]+$/, ""));
  const cover = artwork(name);
  return {
    id,
    name,
    filename: file.name,
    type: file.type,
    size: file.size,
    time: Date.now(),
    favorite: false,
    notes: "",
    tags: "",
    tempo: "",
    keyName: "",
    cover,
    thumb: cover,
  };
}
// Index the old library once without altering or copying its original audio.
export async function loadLibrary() {
  if (!(await imported.get("v1")) && (await Dexie.exists("groove-vault"))) {
    await legacy.open();
    const old: Table<Legacy, string> = legacy.table("records");
    for (const key of await old.toCollection().primaryKeys()) {
      const row = await old.get(key);
      if (!row?.file) continue;
      const id = row.hash || (await hash(row.file));
      if (await tracks.get(id)) continue;
      const { file, ...metadata } = row;
      const track = { ...base(file, id), ...metadata, id, legacy: key };
      track.thumb = track.cover;
      await tracks.put(track);
    }
    await imported.put(true, "v1");
  }
  return tracks.orderBy("time").reverse().toArray();
}
export async function readFile(track: Track) {
  if (track.legacy) {
    if (!legacy.isOpen()) await legacy.open();
    return (await legacy.table("records").get(track.legacy)).file as File;
  }
  if (track.path) {
    const blob = await (
      await (await folder()).getFileHandle(track.path)
    ).getFile();
    return new File([blob], track.filename, { type: track.type });
  }
  const file = await audio.get(track.id);
  if (!file) throw Error("Missing audio");
  return file;
}
export async function importFile(file: File) {
  const id = await hash(file);
  if (await tracks.get(id)) return;
  const track = base(file, id);
  try {
    const { parseBlob } = await import("music-metadata");
    const { common } = await parseBlob(file, { duration: false });
    if (common.bpm) track.tempo = String(common.bpm);
    track.keyName = common.key || "";
    const image = common.picture?.[0];
    if (image)
      Object.assign(
        track,
        await coverSizes(
          new Blob([new Uint8Array(image.data)], { type: image.format }),
        ),
      );
  } catch {
    /* A missing or damaged tag must not prevent playback. */
  }
  let dir: FileSystemDirectoryHandle | undefined;
  const path = crypto.randomUUID();
  try {
    dir = await folder();
    const stream = await (
      await dir.getFileHandle(path, { create: true })
    ).createWritable();
    await file.stream().pipeTo(stream);
    track.path = path;
  } catch {
    await dir?.removeEntry(path).catch(() => {});
    await db.transaction("rw", tracks, audio, async () => {
      await tracks.add(track);
      await audio.put(file, id);
    });
    return track;
  }
  try {
    await tracks.add(track);
  } catch (error) {
    await dir.removeEntry(path);
    throw error;
  }
  return track;
}
export async function updateTrack(t: Track) {
  if (!(await tracks.update(t.id, { ...t })))
    throw Error("Record no longer exists");
}
export async function removeTrack(t: Track) {
  await db.transaction("rw", tracks, audio, async () => {
    await tracks.delete(t.id);
    await audio.delete(t.id);
  });
  if (t.path) await (await folder()).removeEntry(t.path).catch(() => {});
}
