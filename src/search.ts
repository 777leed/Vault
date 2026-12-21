function clean(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\p{M}\W_]+/gu, (m) => m.replace(/[^\p{L}\p{N}]/gu, ""));
}
function score(name: string, q: string) {
  let s = clean(name);
  if (s === q) return 4;
  if (s.includes(q)) return 3;
  if (q.length < 3) return 0;
  let d = Array.from({ length: q.length + 1 }, (_, i) => i),
    best = q.length;
  for (let c of s) {
    let row = [0];
    for (let i = 1; i <= q.length; i++)
      row.push(
        Math.min(row[i - 1] + 1, d[i] + 1, d[i - 1] + Number(c !== q[i - 1])),
      );
    best = Math.min(best, row[q.length]);
    d = row;
  }
  return best <= Math.max(1, Math.floor(q.length / 4)) ? 1 / best : 0;
}
function pretty(name: string) {
  const text = name
    .replace(/_+|\s+-\s+|(?<=[a-z])-(?=[a-z])/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (
    text.replace(/[\p{L}\d]+/gu, (w) =>
      /^(bpm|dj|ep|vip|fx|demo\d)$/i.test(w)
        ? w.toUpperCase()
        : /^[vV]\d+$/.test(w)
          ? w.toLowerCase()
          : w.slice(0, 1).toUpperCase() +
            (w === w.toUpperCase() ? w.slice(1).toLowerCase() : w.slice(1)),
    ) || name
  );
}
async function hash(file: File) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}

export { clean, score, pretty, hash };
