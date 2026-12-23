/**
 * What a profile photo must look like before we send it. The same types the manuscript upload
 * accepts, and a smaller size: the API crops it to a circle anyway. The API enforces its own
 * limits too; this only saves a round trip.
 */
export const AVATAR_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export type AvatarProblem = 'unsupportedType' | 'tooLarge';

export function checkAvatar(file: {
  readonly type: string;
  readonly size: number;
}): AvatarProblem | null {
  if (!AVATAR_TYPES.includes(file.type)) return 'unsupportedType';
  if (file.size > AVATAR_MAX_BYTES) return 'tooLarge';
  return null;
}

/**
 * The problem for a failed upload, from the API's error code (the same codes the manuscript
 * upload uses). Anything else is a plain failure.
 */
export function avatarProblemFromCode(code: string | null): AvatarProblem | 'uploadFailed' {
  switch (code) {
    case 'IMAGE_TOO_LARGE':
      return 'tooLarge';
    case 'IMAGE_TYPE_NOT_SUPPORTED':
    case 'IMAGE_EMPTY':
      return 'unsupportedType';
    default:
      return 'uploadFailed';
  }
}
