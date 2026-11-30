import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { append, cleanup, exists, mtime, read, setup, startDev, waitFor, write } from './helpers.js';

// One smoke test of `bldr dev` watch mode: edits trigger the right rebuilds, including
// SDC assetDependencies, and the watcher survives all of them. Generous timeouts because
// file watching is slow on CI runners (especially macOS/Windows).
const theme = 'web/themes/custom/example';

describe('dev watch mode (drupal-sdc)', { timeout: 120_000 }, () => {
  const ctx = {};

  before(async () => {
    ctx.dir = setup('drupal-sdc');
    ctx.dev = startDev(ctx.dir);
    const ready = await waitFor(() => ctx.dev.output().includes('Ready and waiting for changes!'), 30_000);
    assert.ok(ready, `watcher never became ready:\n${ctx.dev.output()}`);
  });

  after(async () => {
    await ctx.dev?.stop();
    cleanup(ctx.dir);
  });

  /** Append `text` to `src`, then wait for `out` to contain `token`. */
  const editAndExpect = async (src, text, out, token) => {
    append(ctx.dir, src, text);
    const ok = await waitFor(() => {
      try { return read(ctx.dir, out).includes(token); } catch { return false; }
    });
    assert.ok(ok, `${out} never picked up "${token}" from ${src}:\n${ctx.dev.output()}`);
  };

  /** Wait for `file` to be rewritten after `since` (asset dependencies rebuild unchanged content). */
  const expectRebuilt = async (file, since) => {
    assert.ok(await waitFor(() => mtime(ctx.dir, file) > since), `${file} was not rebuilt:\n${ctx.dev.output()}`);
  };

  it('rebuilds theme css', async () => {
    await editAndExpect(`${theme}/assets/src/css/main.css`, '\n.watch-css { color: red; }\n',
      `${theme}/assets/dist/css/main.css`, '.watch-css');
  });

  it('rebuilds theme js', async () => {
    await editAndExpect(`${theme}/assets/src/js/main.js`, '\nwindow.watchJs = "watch-js-token";\n',
      `${theme}/assets/dist/js/main.js`, 'watch-js-token');
  });

  it('rebuilds SDC css and its css asset dependencies', async () => {
    const dep = `${theme}/assets/dist/storybook/sdc.css`;
    const since = mtime(ctx.dir, dep);
    await editAndExpect(`${theme}/components/card/assets/card.css`, '\n.watch-card { color: red; }\n',
      `${theme}/components/card/card.css`, '.watch-card');
    await expectRebuilt(dep, since);
  });

  it('rebuilds SDC sass and its sass asset dependencies', async () => {
    const dep = `${theme}/assets/dist/css/theme.css`;
    const since = mtime(ctx.dir, dep);
    await editAndExpect(`${theme}/components/hero/assets/hero.scss`, '\n.watch-hero { color: red; }\n',
      `${theme}/components/hero/hero.css`, '.watch-hero');
    await expectRebuilt(dep, since);
  });

  it('rebuilds SDC js and its js asset dependencies', async () => {
    const dep = `${theme}/assets/dist/js/main.js`;
    const since = mtime(ctx.dir, dep);
    await editAndExpect(`${theme}/components/card/assets/card.js`, '\nwindow.watchCard = "watch-card-token";\n',
      `${theme}/components/card/card.js`, 'watch-card-token');
    await expectRebuilt(dep, since);
  });

  it('ran the string onChange hook with the absolute path of every edited file', () => {
    const log = read(ctx.dir, 'onchange.log');
    for (const file of [
      'assets/src/css/main.css',
      'assets/src/js/main.js',
      'components/card/assets/card.css',
      'components/hero/assets/hero.scss',
      'components/card/assets/card.js',
    ]) {
      assert.ok(log.includes(path.join(ctx.dir, theme, file)), `onChange missed ${file}:\n${log}`);
    }
  });

  it('routes an SDC file and a theme file edited at the same moment to their own rebuilds', async () => {
    // Both events start while the other's onChange hook is still running.
    append(ctx.dir, `${theme}/components/card/assets/card.css`, '\n.same-moment-card { color: red; }\n');
    append(ctx.dir, `${theme}/assets/src/css/main.css`, '\n.same-moment-theme { color: red; }\n');
    const outputHas = (file, token) => () => {
      try { return read(ctx.dir, file).includes(token); } catch { return false; }
    };
    assert.ok(await waitFor(outputHas(`${theme}/components/card/card.css`, '.same-moment-card')),
      `SDC file was not rebuilt:\n${ctx.dev.output()}`);
    assert.ok(await waitFor(outputHas(`${theme}/assets/dist/css/main.css`, '.same-moment-theme')),
      `theme file was not rebuilt:\n${ctx.dev.output()}`);
  });

  it('rebuilds all SDC css when an sdc.css.prepend file changes', async () => {
    await editAndExpect(`${theme}/assets/src/css/base/breakpoints.css`, '\n.watch-breakpoint { --x: 1; }\n',
      `${theme}/components/card/card.css`, '.watch-breakpoint');
  });

  it('rebuilds all SDC css when a prepend file inside the components dir (outside assets/) changes', async () => {
    await editAndExpect(`${theme}/components/_shared/tokens.css`, '\n.watch-shared-token { --x: 1; }\n',
      `${theme}/components/card/card.css`, '.watch-shared-token');
  });

  it('passes the path to a string hook as data, never as shell syntax', async () => {
    const file = `${theme}/assets/src/css/odd $(touch INJECTED) & name.css`;
    write(ctx.dir, file, '.odd { color: red; }\n');
    const expected = path.join(ctx.dir, file);
    const received = await waitFor(() => {
      try { return read(ctx.dir, 'onchange.log').includes(expected); } catch { return false; }
    });
    assert.ok(received, `hook never received the exact path:\n${read(ctx.dir, 'onchange.log')}\n${ctx.dev.output()}`);
    assert.ok(!exists(ctx.dir, 'INJECTED'), 'the filename was executed by the shell');
  });

  it('is still running after every rebuild', () => {
    assert.equal(ctx.dev.proc.exitCode, null, ctx.dev.output());
  });

  it('respects browsersync.disable (the local config proxy must not start a server)', () => {
    assert.doesNotMatch(ctx.dev.output(), /Access URLs|External:/);
  });
});

describe('dev watch mode: onChange as a function', { timeout: 60_000 }, () => {
  const ctx = {};

  before(async () => {
    ctx.dir = setup('basic');
    // A worst-case hook: records the path, rewrites the file with identical bytes (like a
    // formatter that always writes), then throws. Must run once per edit and never loop.
    write(ctx.dir, 'bldr.config.js', `import fs from 'node:fs';
import { bldrConfig } from '@bluecadet/bldr/config';
export default bldrConfig({
  css: [{ src: 'src/css/*.css', dest: 'dist/css/' }],
  watchPaths: ['src'],
  browsersync: { disable: true },
  onChange: async (file) => {
    fs.appendFileSync('fn-change.log', 'start ' + file + '\\n');
    // Write after a formatter-like delay, outside chokidar's same-path event throttle
    await new Promise((r) => setTimeout(r, 300));
    fs.writeFileSync(file, fs.readFileSync(file));
    fs.appendFileSync('fn-change.log', 'end ' + file + '\\n');
    throw new Error('hook exploded');
  },
});
`);
    ctx.dev = startDev(ctx.dir);
    const ready = await waitFor(() => ctx.dev.output().includes('Ready and waiting for changes!'), 30_000);
    assert.ok(ready, `watcher never became ready:\n${ctx.dev.output()}`);
  });

  after(async () => {
    await ctx.dev?.stop();
    cleanup(ctx.dir);
  });

  const log = () => read(ctx.dir, 'fn-change.log').trim().split('\n');
  const runs = () => log().filter((line) => line.startsWith('start ')).length;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rebuiltWith = (token) => waitFor(() => {
    try { return read(ctx.dir, 'dist/css/main.css').includes(token); } catch { return false; }
  });

  it('calls the function with the absolute path, and a throwing hook never blocks the rebuild', async () => {
    append(ctx.dir, 'src/css/main.css', '\n.fn-hook { color: red; }\n');
    assert.ok(await rebuiltWith('.fn-hook'), `css was not rebuilt:\n${ctx.dev.output()}`);
    assert.ok(log().includes(`start ${path.join(ctx.dir, 'src/css/main.css')}`));
    assert.match(ctx.dev.output(), /hook exploded/);
    assert.equal(ctx.dev.proc.exitCode, null, ctx.dev.output());
  });

  it('does not loop when the hook rewrites the file it was given', async () => {
    await sleep(3_000); // let any echo events arrive
    assert.ok(runs() <= 2, `hook ran ${runs()} times for one edit (looping):\n${ctx.dev.output()}`);
  });

  it('still runs the hook for a real edit after that', async () => {
    const before = runs();
    append(ctx.dir, 'src/css/main.css', '\n.second-edit { color: blue; }\n');
    assert.ok(await rebuiltWith('.second-edit'), `second edit was not rebuilt:\n${ctx.dev.output()}`);
    assert.ok(runs() > before, 'hook did not run for the real edit');
  });

  it('never runs two hooks on the same file at once, and keeps the latest edit', async () => {
    await sleep(1_000); // let the previous test's hook finish
    append(ctx.dir, 'src/css/main.css', '\n.burst-one { color: red; }\n');
    await sleep(50); // second save lands while the first hook is still running
    append(ctx.dir, 'src/css/main.css', '\n.burst-two { color: red; }\n');
    assert.ok(await rebuiltWith('.burst-two'), `latest edit was not rebuilt:\n${ctx.dev.output()}`);
    await sleep(1_500); // let queued work settle

    let running = 0;
    for (const line of log()) {
      running += line.startsWith('start ') ? 1 : -1;
      assert.ok(running <= 1, `hooks overlapped on one file:\n${log().join('\n')}`);
    }
    assert.match(read(ctx.dir, 'src/css/main.css'), /\.burst-two/, 'a hook overwrote the latest edit');
  });
});

describe('dev watch mode: read-only onChange hook (a linter)', { timeout: 60_000 }, () => {
  const ctx = {};

  before(async () => {
    ctx.dir = setup('basic');
    // Reads the file, then takes a while, like a linter. Never writes. Records what it saw.
    write(ctx.dir, 'bldr.config.js', `import fs from 'node:fs';
import { bldrConfig } from '@bluecadet/bldr/config';
export default bldrConfig({
  css: [{ src: 'src/css/*.css', dest: 'dist/css/' }],
  watchPaths: ['src'],
  browsersync: { disable: true },
  onChange: async (file) => {
    fs.writeFileSync('hook-started', '');
    const seen = fs.readFileSync(file, 'utf8').includes('.lint-two') ? 'two' : 'one';
    await new Promise((r) => setTimeout(r, 300));
    fs.appendFileSync('seen.log', seen + '\\n');
  },
});
`);
    ctx.dev = startDev(ctx.dir);
    const ready = await waitFor(() => ctx.dev.output().includes('Ready and waiting for changes!'), 30_000);
    assert.ok(ready, `watcher never became ready:\n${ctx.dev.output()}`);
  });

  after(async () => {
    await ctx.dev?.stop();
    cleanup(ctx.dir);
  });

  const outputHas = (token) => { try { return read(ctx.dir, 'dist/css/main.css').includes(token); } catch { return false; } };

  it('lints and builds a second save that chokidar drops (within its 50ms change throttle)', async () => {
    append(ctx.dir, 'src/css/main.css', '\n.lint-one { color: red; }\n');
    ctx.afterFirstEdit = read(ctx.dir, 'src/css/main.css'); // what the hook checks first
    // Save again the moment the hook starts: within 50ms of the first event, so chokidar
    // drops this save's event entirely. Only bldr re-checking the file can catch it.
    const started = Date.now();
    while (!exists(ctx.dir, 'hook-started') && Date.now() - started < 10_000) {
      await new Promise((r) => setTimeout(r, 2));
    }
    append(ctx.dir, 'src/css/main.css', '\n.lint-two { color: red; }\n');
    const sawLatest = await waitFor(() => {
      try { return read(ctx.dir, 'seen.log').split('\n').includes('two'); } catch { return false; }
    }, 10_000);
    assert.ok(sawLatest, `hook never checked the latest save:\n${(() => { try { return read(ctx.dir, 'seen.log'); } catch { return ''; } })()}`);
    assert.ok(await waitFor(() => outputHas('.lint-two')), `latest save was not built:\n${ctx.dev.output()}`);
  });

  it('rebuilds when a file is reverted to content the hook already checked', async () => {
    await new Promise((r) => setTimeout(r, 1_000)); // let the previous test's work settle
    write(ctx.dir, 'src/css/main.css', ctx.afterFirstEdit); // undo only the second edit
    assert.ok(await waitFor(() => outputHas('.lint-one') && !outputHas('.lint-two')),
      `output still reflects the undone edit:\n${read(ctx.dir, 'dist/css/main.css')}`);
  });
});
