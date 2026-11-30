# Examples


## All Config Options (with defaults)

`bldr.config.js`:

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [...],
  js: [...],
  sass: [...],
  watchPaths: [],          // dev only; default: the whole project
  reloadExtensions: [],    // dev only
  onChange: undefined,     // dev only; a command string or (filepath) => {}
  env: {},
  sdc: {
    directory: '', // or ['', ''],
    assetSubDirectory: 'assets',
    assetDependencies: {
      css: [],
      sass: [],
      js: [],
    },
    css: {
      prepend: [],
      append: [],
    },
  },
  rolldown: {
    inputOptions: {
      transform: { target: 'es2022' },
    },
    outputOptions: {
      format: 'iife',
    },
    plugins: [],
    sdcOptions: {
      bundle: true,
      minify: true,
      format: 'es',
    },
  },
  browsersync: {
    disable: false,
    instanceName: 'bldr-123', // random number by default
  },
});
```


## Drupal theme with SDC

```js
import {bldrConfig} from '@bluecadet/bldr/config';

const theme = './web/themes/custom/my_theme';

export default bldrConfig({
  css: [
    { src: `${theme}/assets/src/css/*.css`, dest: `${theme}/assets/dist/css` },
  ],
  js: [
    { src: `${theme}/assets/src/js/*.js`, dest: `${theme}/assets/dist/js` },
  ],
  watchPaths: [`${theme}/assets`, `${theme}/components`],
  reloadExtensions: ['twig', 'yml'],
  onChange: 'biome check --write --no-errors-on-unmatched',
  sdc: {
    directory: `${theme}/components`,
    css: {
      prepend: [`${theme}/assets/src/css/base/breakpoints.css`],
    },
  },
});
```

`bldr.local.config.js` (not committed):

```js
import { bldrLocalConfig } from '@bluecadet/bldr/config';

export default bldrLocalConfig({
  browsersync: {
    proxy: 'https://my-site.ddev.site',
  },
});
```


## WordPress theme

```js
import {bldrConfig} from '@bluecadet/bldr/config';

const theme = './wp-content/themes/my-theme';

export default bldrConfig({
  css: [
    { src: `${theme}/src/css/*.css`, dest: `${theme}/dist/css` },
  ],
  sass: [
    { src: `${theme}/src/scss/editor.scss`, dest: `${theme}/dist/css` },
  ],
  js: [
    { src: `${theme}/src/js/*.js`, dest: `${theme}/dist/js` },
  ],
  watchPaths: [theme],
  reloadExtensions: ['php'],
});
```
