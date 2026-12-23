import test from "node:test";
import assert from "node:assert/strict";
import { filesFromInput, isAudio } from "../src/folder.ts";

test("recognizes supported audio filenames", () => {
  assert.equal(isAudio("Track.WAV"), true);
  assert.equal(isAudio("mix.flac", ""), true);
  assert.equal(isAudio("notes.txt"), false);
  assert.equal(isAudio("project.flp"), false);
});

test("filters folder input and skips FL Studio Backup folders", () => {
  const make = (path) => {
    const file = new File(["audio"], path.split("/").pop());
    Object.defineProperty(file, "webkitRelativePath", { value: path });
    return file;
  };
  const files = [
    make("Projects/Song/Alpha.wav"),
    make("Projects/Song/Backup/Alpha.wav"),
    make("Projects/Other/backup/Old.mp3"),
    make("Projects/Other/notes.txt"),
    make("Projects/Other/Mix.flac"),
  ];
  assert.deepEqual(
    filesFromInput(files).map((f) => f.name),
    ["Alpha.wav", "Mix.flac"],
  );
});
