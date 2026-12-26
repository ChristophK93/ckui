export interface EntrySource {
  /** The valid value in use. */
  readonly value: string;
  /** Changes when the typed text must be dropped. */
  readonly context: string | number;
}

/**
 * The computation of a text field's `linkedSignal`: the text stays as typed, spaces and rejected
 * entries included, while the value in use is the one it stands for.
 */
export function keepTyped(
  { value, context }: EntrySource,
  previous?: { readonly source: EntrySource; readonly value: string },
): string {
  const keep =
    previous?.source.context === context &&
    (previous.value.trim() === value || previous.source.value === value);
  return keep ? previous.value : value;
}
