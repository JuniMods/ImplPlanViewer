/**
 * Whether the key belongs to an input method, e.g. Enter that accepts a suggestion in Japanese.
 * Safari ends the composition before it reports that key and only marks it with the code 229.
 */
export const isComposing = ({
  isComposing,
  keyCode,
}: Pick<KeyboardEvent, 'isComposing' | 'keyCode'>): boolean => isComposing || keyCode === 229
