import { bldrConfig } from '@bluecadet/bldr/config';
import { themepath } from './paths.config.js';

const themeCSS = { src: `${themepath}/assets/src/css/*.css`, dest: `${themepath}/assets/dist/css/` };
const themeSass = { src: `${themepath}/assets/src/scss/*.scss`, dest: `${themepath}/assets/dist/css/` };
const themeJS = { src: `${themepath}/assets/src/js/*.js`, dest: `${themepath}/assets/dist/js/` };
const storybookCSS = { src: `${themepath}/assets/src/storybook/*.css`, dest: `${themepath}/assets/dist/storybook/` };
const storybookJS = { src: `${themepath}/assets/src/storybook/*.js`, dest: `${themepath}/assets/dist/storybook/` };

export default bldrConfig({
  css: [themeCSS, storybookCSS],
  sass: [themeSass],
  js: [themeJS, storybookJS],
  watchPaths: [`${themepath}/assets`, `${themepath}/components`],
  reloadExtensions: ['twig', 'php', 'html'],
  sdc: {
    directory: `${themepath}/components`,
    assetSubDirectory: 'assets',
    css: {
      prepend: [`${themepath}/assets/src/css/base/breakpoints.css`, `${themepath}/components/_shared/tokens.css`],
      append: [`${themepath}/assets/src/css/base/after.css`],
    },
    assetDependencies: {
      css: [storybookCSS],
      sass: [themeSass],
      js: [themeJS],
    },
  },
  // v3 per-file hook (e.g. 'npx @biomejs/biome check --write'); here a script that logs the path.
  onChange: 'node on-change.mjs',
  // bldr v2 lint config, left on purpose: v3 must warn and ignore it.
  eslint: { useEslint: false },
  stylelint: { useStyleLint: false },
  biome: { useBiome: false },
  // bldr v2 `rollup` config, left unmigrated on purpose: v3 must warn and still build it.
  rollup: {
    outputOptions: {
      format: 'iife',
      globals: { drupal: 'Drupal' },
      banner: '/*! example-theme */',
    },
    useSWC: true,
    useTerser: true,
    sdcOptions: { minify: true, format: 'es' },
  },
  browsersync: { disable: true },
});
