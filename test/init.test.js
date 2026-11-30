import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { configFileContent, localConfigFileContent } from '../dist/lib/utils/configTemplates.js';
import { bldr, cleanup, exists, setup, write } from './helpers.js';

// Round trip: what `bldr init` writes must actually build. The prompt UI itself is a thin
// enquirer wrapper and isn't tested; these configs mirror the shapes its prompts produce.
const answers = {
  minimal: {
    css: [{ src: 'src/css/*.css', dest: 'dist/css/' }],
  },
  allFeatures: {
    css: [{ src: 'src/css/*.css', dest: 'dist/css/' }],
    js: [{ src: 'src/js/*.js', dest: 'dist/js/' }],
    sass: [{ src: 'src/scss/*.scss', dest: 'dist/scss/' }],
    watchPaths: ['src', 'components'],
    reloadExtensions: ['twig'],
    sdc: { directory: 'components', assetSubDirectory: 'assets' },
    rollup: { sdcOptions: { bundle: true, minify: true, format: 'es' }, useBabel: false, useSWC: true, useTerser: true },
    eslint: { useEslint: false },
    stylelint: { useStyleLint: false },
    browsersync: { disable: true },
  },
};

const local = { browsersync: { port: '3000', proxy: 'https://example.ddev.site/' } };

describe('init: generated config files build', () => {
  it('imports helpers from @bluecadet/bldr/config, not the CLI entry', () => {
    assert.match(configFileContent({}), /from '@bluecadet\/bldr\/config'/);
    assert.match(localConfigFileContent({}), /from '@bluecadet\/bldr\/config'/);
  });

  for (const [name, config] of Object.entries(answers)) {
    for (const args of [['build'], ['dev', '--once']]) {
      it(`${name}: ${args.join(' ')}`, (t) => {
        const dir = setup('basic');
        t.after(() => cleanup(dir));
        write(dir, 'components/card/assets/card.css', '.card { color: red; }\n');
        write(dir, 'bldr.config.js', configFileContent(config));
        write(dir, 'bldr.local.config.js', localConfigFileContent(local));

        const r = bldr(dir, ...args);
        assert.equal(r.code, 0, r.out);
        assert.ok(exists(dir, 'dist/css/main.css'));
        if (config.sdc) assert.ok(exists(dir, 'components/card/card.css'));
      });
    }
  }
});
