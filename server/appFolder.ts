// Everything the app keeps on a Mac lives in one folder, ~/Library/Application Support/Mewby: Binder for the notes,
// Floating for the quick note, Whisper for dictation's models.
//
// Until December 2026 the app was called Tabs and the folder was ~/Library/Application Support/Tabs. The first start
// under the new name moves that folder across whole (one rename, nothing copied, nothing left behind). The Mac app
// does the same in desktop/main.mjs, before its server starts.
import { existsSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const support = join(homedir(), 'Library', 'Application Support');
const FOLDER = join(support, 'Mewby');
const OLD_FOLDER = join(support, 'Tabs');

/**
 * The app's folder on a Mac, moved over from the old name first if it is still there. With `move` false (a server
 * pointed at another binder, such as a test's) the user's folder is never moved: it is read from wherever it is now.
 */
export function appFolder(move = true): string {
  if (existsSync(FOLDER) || !existsSync(OLD_FOLDER)) return FOLDER;
  if (!move) return OLD_FOLDER;
  try {
    renameSync(OLD_FOLDER, FOLDER);
    console.log(`Moved ${OLD_FOLDER} to ${FOLDER}.`);
  } catch (err) {
    // The Mac app may have moved it a moment ago. If not, keep using the old folder rather than fail.
    if (!existsSync(FOLDER)) {
      console.warn(`Could not move ${OLD_FOLDER} to ${FOLDER}, so it is used where it is: ${(err as Error).message}`);
      return OLD_FOLDER;
    }
  }
  return FOLDER;
}
