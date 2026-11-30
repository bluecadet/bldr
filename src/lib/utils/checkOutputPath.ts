import fs from 'node:fs';
import path from 'node:path';
import { logWarn } from './loggers.js';

const warnedDirs = new Set<string>();

/**
 * @description Guard a build output path before writing to it. Writes follow symlinks, so a repo
 * that commits a symlink where a built file goes (e.g. next to an SDC component's source) could
 * otherwise make bldr overwrite any file the user can write.
 * - Throws if the output file itself is a symlink.
 * - Warns once per directory if the directory resolves outside the project. That's sometimes
 *   intended (a theme symlinked in from a sibling checkout), so it isn't blocked.
 * Call after the output directory exists.
 */
export function checkOutputPath(file: string): void {
  if ( fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() ) {
    throw new Error(`refusing to write ${file}: it is a symlink`);
  }

  const dir = fs.realpathSync(path.dirname(file));
  const rel = path.relative(fs.realpathSync(process.cwd()), dir);
  const outside = rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);

  if ( outside && !warnedDirs.has(dir) ) {
    warnedDirs.add(dir);
    logWarn('bldr', `writing outside the project: ${dir}`);
  }
}
