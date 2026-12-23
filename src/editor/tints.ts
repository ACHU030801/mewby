/** The soft background tints a table cell or a code block can be given, kept by key as its data-background
 *  (editor.css paints them, the same in both). */
export const TINTS: { key: string | null; label: string }[] = [
  { key: null, label: 'No colour' },
  { key: 'grey', label: 'Grey' },
  { key: 'blue', label: 'Blue' },
  { key: 'teal', label: 'Teal' },
  { key: 'green', label: 'Green' },
  { key: 'yellow', label: 'Yellow' },
  { key: 'red', label: 'Red' },
  { key: 'purple', label: 'Purple' },
];
