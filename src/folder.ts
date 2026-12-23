const AUDIO = /\.(wav|mp3|ogg|opus|aiff?|flac|m4a|aac)$/i;
// FL Studio keeps project backups in a "Backup" folder beside the project files.
const SKIPPED_FOLDERS = new Set(["backup", "backups"]);

export function isAudio(name: string, type = "") {
  return type.startsWith("audio/") || AUDIO.test(name);
}
function skipFolder(name: string) {
  return SKIPPED_FOLDERS.has(name.toLowerCase());
}

type PickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: "read" | "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
};

async function* walkFolder(
  dir: FileSystemDirectoryHandle,
  prefix = "",
): AsyncGenerator<File> {
  for await (const entry of dir.values()) {
    if (entry.kind === "directory") {
      if (skipFolder(entry.name)) continue;
      try {
        yield* walkFolder(entry as FileSystemDirectoryHandle, prefix + entry.name + "/");
      } catch {
        /* Skip folders the browser cannot read. */
      }
    } else if (isAudio(entry.name)) {
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        if (isAudio(file.name, file.type)) yield file;
      } catch {
        /* Skip files that disappear or cannot be read. */
      }
    }
  }
}

/** Uses the File System Access directory picker when available. */
export async function pickFolder(onScan?: () => void) {
  const pick = (window as PickerWindow).showDirectoryPicker;
  if (typeof pick !== "function") return undefined;
  const root = await pick.call(window, { id: "vault-folder", mode: "read" });
  onScan?.();
  const files: File[] = [];
  for await (const file of walkFolder(root)) files.push(file);
  return files;
}

/** Filters a webkitdirectory input the same way as the folder walker. */
export function filesFromInput(list: FileList | null) {
  const files: File[] = [];
  for (const file of Array.from(list || [])) {
    if (!isAudio(file.name, file.type)) continue;
    const relative =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    const folders = relative.split(/[\\/]/).slice(0, -1);
    if (folders.some(skipFolder)) continue;
    files.push(file);
  }
  return files;
}
