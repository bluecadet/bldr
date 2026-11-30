# Examples

::: warning bldr v2
These docs are for bldr v2. See the [latest docs](/) or [upgrading to bldr v3](/upgrading).
:::

## All Config Options (with defaults)

`bldr.config.js`:

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [...],
  js: [...],
  sass: [...],
  esBuild: {
    plugins: [],
    overridePlugins: false,
  },
  sdc: {
    directory: '' // or ['', ''],
    assetSubDirectory: 'assets',
  },
  rollup: {
    useBabel: true,
    babelPluginOptions: {babelHelpers: 'bundled' },
    useSWC: false,
    swcPluginOptions: {},
    useTerser: true,
    terserOptions: {}
    sdcOptions: {
      bundle: true,
      minify: true,
      format: 'es'
    }
    inputOptions: {},
    inputPlugins: [],
    overrideInputPlugins: false,
    outputOptions: { format: 'iife' },
    outputPlugins: [],
    overrideOutputPlugins: false,
  },
  eslint: {
    useEslint: true,
    options: {},
    forceBuildIfError: true,
  },
  stylelint: {
    useStyleLint: true,
    forceBuildIfError: true,
  },
  sassConfig: {
    useLegacy: false
  },
  browsersync: {
    disable: false,
    instanceName: null,
  },
});
```