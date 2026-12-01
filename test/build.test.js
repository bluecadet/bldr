import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { bldr, cleanup, exists, read, setup, write } from './helpers.js';

// Bundled, minified IIFE: no module syntax left, wrapped in a function.
const assertMinifiedIife = (js) => {
  assert.doesNotMatch(js, /^\s*import\s|\brequire\(/m, 'imports should be bundled');
  assert.match(js.trimStart(), /^(\/\*![^]*?\*\/\s*)?(!function|\(function|\(\(\)\s*=>)/, 'should be an IIFE');
  assert.ok(js.trim().split('\n').length <= 3, 'should be minified');
};

/**
 * Build a fixture once per command, then run assertions against the output.
 * @param {string} fixture
 * @param {string[]} args
 */
const built = (fixture, args) => {
  const ctx = {};
  before(() => {
    ctx.dir = setup(fixture);
    ctx.result = bldr(ctx.dir, ...args);
  });
  after(() => cleanup(ctx.dir));
  it('exits 0', () => assert.equal(ctx.result.code, 0, ctx.result.out));
  return ctx;
};

describe('basic: css + sass + js', () => {
  describe('build', () => {
    const b = built('basic', ['build']);

    it('runs css through the project postcss config with bldrEnv=build', () => {
      const css = read(b.dir, 'dist/css/main.css');
      assert.match(css, /\.basic/);
      assert.match(css, /bldr-env:build/);
      assert.ok(!exists(b.dir, 'dist/css/main.css.map'), 'no css map in build');
    });

    it('compiles sass compressed, resolving @use partials, without a map', () => {
      const css = read(b.dir, 'dist/scss/main.css');
      assert.match(css, /\.card \.title\{margin:0\}/);
      assert.match(css, /\.card\{color:#(f06|ff0066)\}/);
      assert.ok(!exists(b.dir, 'dist/scss/main.css.map'), 'no sass map in build');
    });

    it('bundles esm + commonjs imports into one minified iife without comments', () => {
      const js = read(b.dir, 'dist/js/main.js');
      assert.match(js, /hello-from-greet/);
      assert.match(js, /legacy-cjs-value/);
      assert.doesNotMatch(js, /should not survive/);
      assertMinifiedIife(js);
    });

    it('targets es2022 by default (optional chaining is left as-is)', () => {
      assert.match(read(b.dir, 'dist/js/main.js'), /\?\./);
    });
  });

  describe('dev --once', () => {
    const b = built('basic', ['dev', '--once']);

    it('runs css through postcss with bldrEnv=dev and writes a map', () => {
      assert.match(read(b.dir, 'dist/css/main.css'), /bldr-env:dev/);
      assert.ok(exists(b.dir, 'dist/css/main.css.map'));
    });

    it('compiles sass expanded with a map', () => {
      assert.match(read(b.dir, 'dist/scss/main.css'), /\.card \.title \{\n\s+margin: 0;/);
      assert.ok(exists(b.dir, 'dist/scss/main.css.map'));
    });

    it('bundles js with a map', () => {
      const js = read(b.dir, 'dist/js/main.js');
      assert.match(js, /hello-from-greet/);
      assert.match(js, /legacy-cjs-value/);
      assert.ok(exists(b.dir, 'dist/js/main.js.map'));
    });
  });
});

describe('rolldown config', () => {
  /** Run `build` on the basic fixture with extra top-level config merged in. */
  const buildWith = (t, extra) => {
    const dir = setup('basic');
    t.after(() => cleanup(dir));
    write(dir, 'bldr.config.js', `import { bldrConfig } from '@bluecadet/bldr/config';
export default bldrConfig({
  js: [{ src: 'src/js/*.js', dest: 'dist/js/' }],
  ...${extra},
});
`);
    return { dir, result: bldr(dir, 'build') };
  };

  it('lowers syntax with inputOptions.transform.target', (t) => {
    const { dir, result } = buildWith(t, `{ rolldown: { inputOptions: { transform: { target: 'es2015' } } } }`);
    assert.equal(result.code, 0, result.out);
    const js = read(dir, 'dist/js/main.js');
    assert.doesNotMatch(js, /\?\.|\?\?/);
    assert.match(js, /fallback-value/);
  });

  it('respects outputOptions.minify: false', (t) => {
    const { dir, result } = buildWith(t, `{ rolldown: { outputOptions: { minify: false } } }`);
    assert.equal(result.code, 0, result.out);
    assert.ok(read(dir, 'dist/js/main.js').split('\n').length > 3, 'should not be minified');
  });

  it('maps legacy rollup.useTerser: false to no minification, with a warning', (t) => {
    const { dir, result } = buildWith(t, `{ rollup: { useTerser: false } }`);
    assert.equal(result.code, 0, result.out);
    assert.match(result.out, /`rollup` config is deprecated/);
    assert.ok(read(dir, 'dist/js/main.js').split('\n').length > 3, 'should not be minified');
  });

  it('warns that esBuild config is ignored', (t) => {
    const { result } = buildWith(t, `{ esBuild: { plugins: [] } }`);
    assert.equal(result.code, 0, result.out);
    assert.match(result.out, /`esBuild` config was removed/);
  });
});

describe('removed in bldr v3', () => {
  it('`bldr lint` exits 1 and says what to run instead', (t) => {
    const dir = setup('basic');
    t.after(() => cleanup(dir));
    const r = bldr(dir, 'lint');
    assert.equal(r.code, 1);
    assert.match(r.out, /`bldr lint` was removed in bldr v3/);
  });

  it('warns that sassConfig is ignored, and sass still builds', (t) => {
    const dir = setup('basic');
    t.after(() => cleanup(dir));
    write(dir, 'bldr.config.js', `import { bldrConfig } from '@bluecadet/bldr/config';
export default bldrConfig({
  sass: [{ src: 'src/scss/*.scss', dest: 'dist/scss/' }],
  sassConfig: { useLegacy: true },
});
`);
    const r = bldr(dir, 'build');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /`sassConfig` config was removed in bldr v3/);
    assert.ok(exists(dir, 'dist/scss/main.css'));
  });
});

describe('env: --env switches asset config', () => {
  const ctx = {};
  before(() => { ctx.dir = setup('env'); });
  after(() => cleanup(ctx.dir));

  it('builds the named env to its own dest', () => {
    const r = bldr(ctx.dir, 'build', '--env', 'staging');
    assert.equal(r.code, 0, r.out);
    assert.ok(exists(ctx.dir, 'dist-staging/main.css'));
    assert.ok(!exists(ctx.dir, 'dist/main.css'), 'default dest should be untouched');
  });

  it('fails on an unknown env', () => {
    const r = bldr(ctx.dir, 'build', '--env', 'nope');
    assert.equal(r.code, 1);
    assert.match(r.out, /No env found for nope/);
  });
});

describe('local-config: bldr.local.config.js applies to dev only', () => {
  const ctx = {};
  before(() => { ctx.dir = setup('local-config'); });
  after(() => cleanup(ctx.dir));

  it('build ignores the local config', () => {
    const r = bldr(ctx.dir, 'build');
    assert.equal(r.code, 0, r.out);
    assert.ok(exists(ctx.dir, 'dist/main.css'));
    assert.ok(!exists(ctx.dir, 'dist-local/main.css'));
  });

  it('dev --once merges the local config over the main config', () => {
    const r = bldr(ctx.dir, 'dev', '--once');
    assert.equal(r.code, 0, r.out);
    assert.ok(exists(ctx.dir, 'dist-local/main.css'));
  });
});

describe('drupal-sdc: theme assets + single directory components', () => {
  const theme = 'web/themes/custom/example';

  describe('build', () => {
    const b = built('drupal-sdc', ['build']);

    it('builds theme and storybook css', () => {
      assert.match(read(b.dir, `${theme}/assets/dist/css/main.css`), /bldr-env:build/);
      assert.ok(exists(b.dir, `${theme}/assets/dist/storybook/sdc.css`));
    });

    it('builds theme sass', () => {
      assert.match(read(b.dir, `${theme}/assets/dist/css/theme.css`), /\.theme-sass \.inner\{color:teal\}/);
    });

    it('builds theme js as a minified iife, keeping the /*! banner', () => {
      const js = read(b.dir, `${theme}/assets/dist/js/main.js`);
      assert.match(js, /example-theme/);
      assert.match(js, /theme-main/);
      assertMinifiedIife(js);
      assert.ok(exists(b.dir, `${theme}/assets/dist/storybook/preview.js`));
    });

    it('builds SDC css and sass next to the component', () => {
      assert.match(read(b.dir, `${theme}/components/card/card.css`), /\.card/);
      assert.match(read(b.dir, `${theme}/components/hero/hero.css`), /\.hero \.title\{font-size:2rem\}/);
    });

    it('wraps SDC css with sdc.css.prepend and append files, in order', () => {
      const css = read(b.dir, `${theme}/components/card/card.css`);
      const [before, card, after] = ['.sdc-prepended-breakpoints', '.card', '.sdc-appended-utilities'].map((s) => css.indexOf(s));
      assert.ok(before >= 0 && card > before && after > card, `unexpected order:\n${css}`);
    });

    it('keeps a component\'s leading @layer statement and @import first, prepending after them', () => {
      const css = read(b.dir, `${theme}/components/promo/promo.css`);
      const order = ['@layer reset, theme;', "@import 'shared/promo-tokens.css'", '.sdc-prepended-breakpoints', '.promo'].map((s) => css.indexOf(s));
      assert.ok(order[0] >= 0 && order.every((pos, i) => i === 0 || pos > order[i - 1]), `unexpected order:\n${css}`);
    });

    it('does not wrap theme css or SDC sass', () => {
      assert.doesNotMatch(read(b.dir, `${theme}/assets/dist/css/main.css`), /sdc-prepended|sdc-appended/);
      assert.doesNotMatch(read(b.dir, `${theme}/components/hero/hero.css`), /sdc-prepended|sdc-appended/);
    });

    it('builds SDC js in sdcOptions.format (es)', () => {
      const js = read(b.dir, `${theme}/components/card/card.js`);
      assert.match(js, /card-ready/);
      assert.match(js, /\bexport\b/);
    });

    it('still builds an unmigrated bldr v2 config, warning about each removed key', () => {
      assert.match(b.result.out, /`rollup` config is deprecated/);
      assert.match(b.result.out, /Ignoring rollup\.useSWC/);
      for (const key of ['eslint', 'stylelint', 'biome']) {
        assert.match(b.result.out, new RegExp(`\`${key}\` config was removed in bldr v3`));
      }
    });

    it('does not run onChange outside watch mode', () => {
      assert.ok(!exists(b.dir, 'onchange.log'));
    });
  });

  describe('dev --once', () => {
    const b = built('drupal-sdc', ['dev', '--once']);

    it('builds theme, storybook, and SDC assets', () => {
      for (const file of [
        'assets/dist/css/main.css',
        'assets/dist/css/theme.css',
        'assets/dist/js/main.js',
        'assets/dist/storybook/sdc.css',
        'assets/dist/storybook/preview.js',
        'components/card/card.css',
        'components/card/card.js',
        'components/hero/hero.css',
      ]) {
        assert.ok(exists(b.dir, `${theme}/${file}`), `missing ${file}`);
      }
    });

    it('builds SDC js in the same format as build (dev/build parity)', () => {
      assert.match(read(b.dir, `${theme}/components/card/card.js`), /\bexport\b/);
    });
  });
});

describe('wp-theme: theme, storybook, and editor asset groups', () => {
  const theme = 'wp-content/themes/example';
  const outputs = [
    'assets/dist/css/main.css',
    'assets/dist/js/main.js',
    'assets/dist/storybook/preview.css',
    'assets/dist/storybook/preview.js',
    'editor/styles/dist/editor.css',
    'editor/scripts/dist/blocks.js',
  ];

  describe('build', () => {
    const b = built('wp-theme', ['build']);

    it('builds every asset group', () => {
      for (const file of outputs) assert.ok(exists(b.dir, `${theme}/${file}`), `missing ${file}`);
    });

    it('runs rolldown plugins, letting dead code drop out', () => {
      const js = read(b.dir, `${theme}/editor/scripts/dist/blocks.js`);
      assert.doesNotMatch(js, /process\.env/);
      assert.doesNotMatch(js, /debug-only-branch/);
      assert.match(js, /editor-blocks-ready/);
      assertMinifiedIife(js);
    });
  });

  describe('dev --once', () => {
    const b = built('wp-theme', ['dev', '--once']);

    it('builds every asset group', () => {
      for (const file of outputs) assert.ok(exists(b.dir, `${theme}/${file}`), `missing ${file}`);
    });
  });
});


describe('output paths: a repo cannot redirect writes through symlinks', () => {
  const theme = 'web/themes/custom/example';
  const ctx = {};

  before(() => {
    // Victim files live outside the project, like ~/.ssh/authorized_keys would
    ctx.outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bldr-outside-')));
    ctx.victim = path.join(ctx.outside, 'victim.txt');
  });
  after(() => cleanup(ctx.outside));

  /** Fixture with `link` (relative to the project) pointing at `target`; skips where symlinks need admin (Windows) */
  const withSymlink = (t, link, target, type, fixture = 'drupal-sdc') => {
    const dir = setup(fixture);
    t.after(() => cleanup(dir));
    try {
      fs.mkdirSync(path.dirname(path.join(dir, link)), { recursive: true });
      fs.symlinkSync(target, path.join(dir, link), type);
    } catch (error) {
      if ( error.code === 'EPERM' ) return t.skip('creating symlinks needs elevated rights here');
      throw error;
    }
    return dir;
  };

  for (const [name, output] of [['css', 'card.css'], ['js', 'card.js']]) {
    it(`refuses to write SDC ${name} through a committed symlink`, (t) => {
      fs.writeFileSync(ctx.victim, 'original');
      const dir = withSymlink(t, `${theme}/components/card/${output}`, ctx.victim, 'file');
      if ( !dir ) return;

      const r = bldr(dir, 'build');
      assert.notEqual(r.code, 0, r.out);
      assert.match(r.out, /refusing to write .* it is a symlink/);
      assert.equal(fs.readFileSync(ctx.victim, 'utf8'), 'original');
    });
  }

  it('refuses to write a plugin-emitted asset through a symlink', (t) => {
    fs.writeFileSync(ctx.victim, 'original');
    const dir = withSymlink(t, 'dist/js/extra.txt', ctx.victim, 'file', 'basic');
    if ( !dir ) return;
    fs.writeFileSync(path.join(dir, 'bldr.config.js'), `
      import { bldrConfig } from '@bluecadet/bldr/config';
      const emit = { name: 'emit', generateBundle() { this.emitFile({ type: 'asset', fileName: 'extra.txt', source: 'pwned' }); } };
      export default bldrConfig({
        js: [{ src: 'src/js/*.js', dest: 'dist/js/' }],
        rolldown: { plugins: [emit] },
        browsersync: { disable: true },
      });
    `);

    const r = bldr(dir, 'build');
    assert.notEqual(r.code, 0, r.out);
    assert.match(r.out, /refusing to write .*extra\.txt.* it is a symlink/);
    assert.equal(fs.readFileSync(ctx.victim, 'utf8'), 'original');
  });

  it('ignores a symlink at the map path when no external sourcemap is written (build)', (t) => {
    fs.writeFileSync(ctx.victim, 'original');
    const dir = withSymlink(t, 'dist/js/main.js.map', ctx.victim, 'file', 'basic');
    if ( !dir ) return;

    const r = bldr(dir, 'build');
    assert.equal(r.code, 0, r.out);
    assert.ok(fs.existsSync(path.join(dir, 'dist/js/main.js')));
    assert.equal(fs.readFileSync(ctx.victim, 'utf8'), 'original');
  });

  it('keeps the plugin write lifecycle: outputOptions can move the bundle, writeBundle still runs', (t) => {
    const dir = setup('basic');
    t.after(() => cleanup(dir));
    fs.writeFileSync(path.join(dir, 'bldr.config.js'), `
      import fs from 'node:fs';
      import { bldrConfig } from '@bluecadet/bldr/config';
      const move = {
        name: 'move',
        outputOptions(o) { return { ...o, file: 'public/app.js' }; },
        writeBundle(o, bundle) { fs.writeFileSync('public/manifest.txt', Object.keys(bundle).join(',')); },
      };
      export default bldrConfig({
        js: [{ src: 'src/js/*.js', dest: 'dist/js/' }],
        rolldown: { plugins: [move] },
        browsersync: { disable: true },
      });
    `);

    const r = bldr(dir, 'build');
    assert.equal(r.code, 0, r.out);
    assert.ok(exists(dir, 'public/app.js'), 'bundle written where the plugin moved it');
    assert.ok(!exists(dir, 'dist/js/main.js'), 'not at the original path');
    assert.equal(read(dir, 'public/manifest.txt'), 'app.js');
  });

  it('warns, but still builds, when an output directory resolves outside the project', (t) => {
    const dist = path.join(ctx.outside, 'dist');
    fs.mkdirSync(dist, { recursive: true });
    const dir = withSymlink(t, `${theme}/assets/dist`, dist, 'dir');
    if ( !dir ) return;

    const r = bldr(dir, 'build');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /writing outside the project/);
    assert.ok(fs.existsSync(path.join(dist, 'css', 'main.css')));
  });
});
