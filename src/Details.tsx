import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { type Track, readFile } from "./storage";
import { discard, save, set, useVault } from "./store";
export function Details({ track: t }: { track: Track }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [favorite, star] = useState(t.favorite);
  const [error, fail] = useState("");
  const [confirm, ask] = useState(false);
  const [busy, lock] = useState(false);
  const catalog = useVault(
    (s) => s.tracks.length - s.tracks.findIndex((r) => r.id === t.id),
  );
  const close = () => set({ editing: undefined });
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return () => node.close();
    }
    // Promote the card before it is shown and start from the edge so the
    // first painted frame is already the beginning of the flip.
    gsap.set(node, {
      rotationY: -78,
      opacity: 0,
      transformPerspective: 900,
      transformOrigin: "50% 50%",
      force3D: true,
      willChange: "transform, opacity",
    });
    const flip = gsap.to(node, {
      rotationY: 0,
      opacity: 1,
      duration: 0.36,
      ease: "power3.out",
      force3D: true,
      onComplete: () =>
        gsap.set(node, {
          clearProps: "transform,opacity,willChange,transformPerspective",
        }),
    });
    return () => {
      flip.kill();
      gsap.killTweensOf(node);
      node.close();
    };
  }, []);
  async function download() {
    try {
      const file = await readFile(t),
        a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = t.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      fail("Unable to download the original");
    }
  }
  return (
    <dialog
      ref={dialog}
      id="back"
      aria-label="Project details"
      onCancel={close}
    >
      <form
        id="edit"
        hidden={confirm}
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const field = (k: string) => String(data.get(k) || "").trim();
          const name = field("name");
          if (!name) {
            fail("Title cannot be empty");
            return;
          }
          lock(true);
          try {
            await save(t, {
              name,
              tempo: field("tempo"),
              keyName: field("keyName"),
              tags: field("tags"),
              notes: field("notes"),
              favorite,
            });
            close();
          } catch {
            fail("Unable to save changes");
            lock(false);
          }
        }}
      >
        <div className="row">
          <small>VAULT / {String(catalog).padStart(3, "0")} · SIDE B</small>
          <button
            type="button"
            className="icon"
            aria-label="Favorite"
            aria-pressed={favorite}
            onClick={() => star(!favorite)}
          >
            {favorite ? "★" : "☆"}
          </button>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <h2>{t.name}</h2>
        <small>
          Added {new Date(t.time).toLocaleDateString()} ·{" "}
          {(t.size / 1048576).toFixed(1)} MB
        </small>
        <label>
          Title
          <input
            name="name"
            defaultValue={t.name}
            maxLength={120}
            required
            autoComplete="off"
          />
        </label>
        <div className="row">
          <label>
            BPM
            <input
              name="tempo"
              defaultValue={t.tempo}
              type="number"
              min="1"
              max="999"
              step="any"
            />
          </label>
          <label>
            Key
            <input name="keyName" defaultValue={t.keyName} maxLength={24} />
          </label>
        </div>
        <label>
          Tags
          <input
            name="tags"
            defaultValue={t.tags}
            placeholder="Demos, ambient, EP 01"
            maxLength={300}
          />
        </label>
        <label>
          Project notes
          <textarea name="notes" defaultValue={t.notes} rows={3} />
        </label>
        <div className="row actions">
          <button id="original" type="button" onClick={download}>
            Download original
          </button>
          <button
            disabled={busy}
            id="discard"
            type="button"
            onClick={() => ask(true)}
          >
            Remove
          </button>
          <button id="commit" disabled={busy}>
            Save
          </button>
        </div>
      </form>
      {confirm && (
        <>
          <p>Remove “{t.name}” from Vault on this device?</p>
          <button onClick={() => ask(false)}>Cancel</button>
          <button
            id="remove"
            disabled={busy}
            onClick={async () => {
              lock(true);
              try {
                await discard(t);
              } catch {
                fail("Could not remove this track");
                lock(false);
              }
            }}
          >
            Remove
          </button>
        </>
      )}
      <div role="alert">{error}</div>
    </dialog>
  );
}
