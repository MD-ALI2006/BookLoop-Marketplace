const CLOTHS = [
  'var(--cloth-1)',
  'var(--cloth-2)',
  'var(--cloth-3)',
  'var(--cloth-4)',
  'var(--cloth-5)',
  'var(--cloth-6)',
  'var(--cloth-7)',
];

/** Small, stable string hash (FNV-1a) so the same book always gets the same cover. */
function hash(input = '') {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function clothFor(seed) {
  return CLOTHS[hash(seed) % CLOTHS.length];
}

/** Spine width/height for the shelf, varied but deterministic per book. */
export function spineSize(seed) {
  const h = hash(seed);
  return {
    width: 38 + (h % 22), // 38–59px
    height: 72 + ((h >> 5) % 26), // 72–97% of the shelf
  };
}
