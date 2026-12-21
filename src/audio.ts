// Prepare the graph only after a user gesture. Keep native playback if Web Audio is unavailable.
export const player = new Audio();
player.volume = 0.75;
let context: AudioContext | undefined;
let trim: GainNode | undefined;
export function unlockAudio() {
  if (!window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") {
      context
        .resume()
        .then(connect)
        .catch(() => {});
    } else connect();
  } catch {
    /* Native audio still works without a graph. */
  }
}
function connect() {
  if (trim || !context || context.state !== "running") return;
  const gain = context.createGain();
  gain.connect(context.destination);
  const source = context.createMediaElementSource(player);
  gain.gain.value = player.volume;
  player.volume = 1;
  source.connect(gain);
  trim = gain;
}
export function adjustVolume(value: number) {
  if (trim && context)
    trim.gain.setTargetAtTime(value, context.currentTime, 0.012);
  else player.volume = value;
}
