/**
 * What a manuscript photo must look like before we send it.
 *
 * ASSUMPTION: the spec asks to validate type and size but gives no limits. These mirror what
 * the browser can preview and what a phone photo weighs; confirm them with the backend, which
 * must enforce its own limits anyway.
 */
export const ACCEPTED_IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type ImageProblem = 'unsupportedType' | 'tooLarge';

export function checkImage(file: {
  readonly type: string;
  readonly size: number;
}): ImageProblem | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'unsupportedType';
  if (file.size > MAX_IMAGE_BYTES) return 'tooLarge';
  return null;
}
