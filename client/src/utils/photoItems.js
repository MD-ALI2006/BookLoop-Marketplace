/*
 * Photo items used by ImagePicker: either a photo already stored on the listing
 * (`existing`) or a newly picked file (`file`, previewed through an object URL).
 */
let keySeq = 0;

/** A photo already stored on the listing. */
export function existingItem(image, url) {
  keySeq += 1;
  return { key: `e${keySeq}`, existing: image, url };
}

/** A newly picked file; `url` is an object URL that must be revoked when dropped. */
export function newItem(file) {
  keySeq += 1;
  return { key: `n${keySeq}`, file, url: URL.createObjectURL(file) };
}

export function revokeItem(item) {
  if (item.file) URL.revokeObjectURL(item.url);
}
