import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BIN = path.join(ROOT, 'dist', 'index.js');

/**
 * Copy a fixture into a fresh temp dir. `@bluecadet/bldr/config` resolves to a two-file
 * shim that re-exports this repo's dist, so no symlinks (safe cleanup on every OS).
 */
export function setup(name) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `bldr-${name}-`)));
  fs.cpSync(path.join(ROOT, 'test', 'fixtures', name), dir, { recursive: true });

  const shim = path.join(dir, 'node_modules', '@bluecadet', 'bldr');
  fs.mkdirSync(shim, { recursive: true });
  fs.writeFileSync(path.join(shim, 'package.json'), JSON.stringify({
    name: '@bluecadet/bldr',
    type: 'module',
    exports: { './config': './config.js' },
  }));
  const configUrl = pathToFileURL(path.join(ROOT, 'dist', 'config.js')).href;
  fs.writeFileSync(path.join(shim, 'config.js'), `export * from ${JSON.stringify(configUrl)};\n`);

  return dir;
}

// Retries cover Windows briefly holding handles in a dir a just-exited process used.
export const cleanup = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });

/** Run the bldr CLI to completion. */
export function bldr(cwd, ...args) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8', timeout: 120_000 });
  return { code: r.status, out: stripVTControlCharacters(`${r.stdout}${r.stderr}`) };
}

/** Start `bldr dev` (watch mode) in the background. */
export function startDev(cwd) {
  const proc = spawn(process.execPath, [BIN, 'dev'], { cwd });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  const exited = new Promise((resolve) => proc.once('exit', resolve));

  return {
    proc,
    output: () => stripVTControlCharacters(out),
    /** Kill the watcher and wait for it to exit (Windows can't delete a running process's cwd). */
    stop: () => {
      if (proc.exitCode === null && proc.signalCode === null) proc.kill();
      return exited;
    },
  };
}

export const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
export const exists = (dir, file) => fs.existsSync(path.join(dir, file));
export const mtime = (dir, file) => (exists(dir, file) ? fs.statSync(path.join(dir, file)).mtimeMs : 0);
export const append = (dir, file, text) => fs.appendFileSync(path.join(dir, file), text);
export const write = (dir, file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

/** Poll until `check()` is truthy or the timeout passes. Returns the final result. */
export async function waitFor(check, timeout = 15_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return Boolean(check());
}
