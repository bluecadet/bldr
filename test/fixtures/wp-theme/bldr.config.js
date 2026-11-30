import { bldrConfig } from '@bluecadet/bldr/config';
import { themepath } from './paths.config.js';

// Stand-in for a third-party rollup plugin (e.g. inject-process-env): proves `inputPlugins` run.
const replaceNodeEnv = {
  name: 'replace-node-env',
  transform: (code) => code.replaceAll('process.env.NODE_ENV', JSON.stringify('production')),
};

const themeCSS = { src: `${themepath}/assets/src/css/*.css`, dest: `${themepath}/assets/dist/css/` };
const themeJS = { src: `${themepath}/assets/src/js/*.js`, dest: `${themepath}/assets/dist/js/` };
const storybookCSS = { src: `${themepath}/assets/src/storybook/*.css`, dest: `${themepath}/assets/dist/storybook/` };
const storybookJS = { src: `${themepath}/assets/src/storybook/*.js`, dest: `${themepath}/assets/dist/storybook/` };
const editorCSS = { src: `${themepath}/editor/styles/src/*.css`, dest: `${themepath}/editor/styles/dist/` };
const editorJS = { src: `${themepath}/editor/scripts/src/*.js`, dest: `${themepath}/editor/scripts/dist/` };

export default bldrConfig({
  css: [themeCSS, storybookCSS, editorCSS],
  js: [themeJS, storybookJS, editorJS],
  watchPaths: [themepath],
  reloadExtensions: ['twig', 'php', 'html'],
  eslint: { useEslint: false },
  stylelint: { useStyleLint: false },
  biome: { useBiome: false },
  rollup: {
    outputOptions: {
      format: 'iife',
      globals: { wp: 'wp' },
    },
    useSWC: true,
    useTerser: true,
    inputPlugins: [replaceNodeEnv],
  },
  browsersync: {
    port: 3000,
    proxy: 'https://example.ddev.site/',
  },
});
