import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ROOT, bldr, cleanup, setup, write } from './helpers.js';

// A broken source file must fail both one-shot commands (exit 1), so CI catches it.
const broken = {
  scss: ['src/scss/broken.scss', '.a { color: '],
  js: ['src/js/broken.js', 'const = ;'],
  css: ['src/css/broken.css', '.a { color: red'],
};

describe('broken sources exit 1', () => {
  for (const [kind, [file, source]] of Object.entries(broken)) {
    for (const args of [['build'], ['dev', '--once']]) {
      it(`${kind}: ${args.join(' ')}`, (t) => {
        const dir = setup('basic');
        t.after(() => cleanup(dir));
        write(dir, file, source);
        const r = bldr(dir, ...args);
        assert.equal(r.code, 1, r.out);
      });
    }
  }
});

describe('config errors', () => {
  it('fails when an sdc.css.prepend file is missing', (t) => {
    const dir = setup('drupal-sdc');
    t.after(() => cleanup(dir));
    fs.rmSync(path.join(dir, 'web/themes/custom/example/assets/src/css/base/breakpoints.css'));
    const r = bldr(dir, 'build');
    assert.equal(r.code, 1);
    assert.match(r.out, /breakpoints\.css/);
  });

  it('fails without a bldr.config.js', (t) => {
    const dir = setup('basic');
    t.after(() => cleanup(dir));
    fs.rmSync(path.join(dir, 'bldr.config.js'));
    const r = bldr(dir, 'build');
    assert.equal(r.code, 1);
    assert.match(r.out, /Missing required bldr\.config\.js/);
  });
});


describe('cli', () => {
  it('prints the package version for --version and -v', () => {
    const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    for (const flag of ['--version', '-v']) {
      const r = bldr(ROOT, flag);
      assert.equal(r.code, 0, r.out);
      assert.equal(r.out.trim(), version);
    }
  });
});
