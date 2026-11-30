---
outline: deep
---

# Rolldown

[Rolldown](https://rolldown.rs) bundles javascript for both `bldr dev` and `bldr build`, so both commands produce the same code. Only minification and sourcemaps differ.

Rolldown resolves `node_modules` imports, handles CommonJS, lowers newer syntax to the target, and minifies. No Babel, SWC, or Terser setup is needed.

The `rolldown` key in bldrConfig has the following options:

## Defaults

| | `dev` | `build` |
| --- | --- | --- |
| Syntax target | `es2022` | `es2022` |
| Format | `iife` | `iife` |
| Minified | no | yes |
| Sourcemap | yes | no |

SDC js uses `es` format instead. See [sdcOptions](#sdcoptions).

## Options

### inputOptions

`object` - Default: `{ transform: { target: 'es2022' } }`

Rolldown [input options](https://rolldown.rs/reference/Interface.InputOptions). bldr sets `input` for each file. `transform` is merged with the default, so you only need to set what you change.

To support older browsers, lower the target:

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  rolldown: {
    inputOptions: {
      transform: { target: 'es2018' },
    },
  },
});
```

::: info
Rolldown can lower syntax to `es2015` at the oldest. For ES5 output, add a Babel or SWC Rollup plugin through `plugins`.
:::

### outputOptions

`object` - Default: `{ format: 'iife', minify: true, sourcemap: false }` in `build`, `{ format: 'iife', minify: false, sourcemap: true }` in `dev`

Rolldown [output options](https://rolldown.rs/reference/Interface.OutputOptions). bldr sets `file` for each file. Anything you set replaces that default, in both `dev` and `build`.

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  rolldown: {
    outputOptions: {
      format: 'es',
      banner: '/*! my-theme */',
    },
  },
});
```

### plugins

`array` - Default: `[]`

Rolldown plugins, or Rollup plugins that Rolldown supports. They're added after any `inputOptions.plugins`.

### sdcOptions

These options only apply to js files inside the `sdc.directory` path:


::: info Options

#### bundle

`boolean` - Default: `true`

Set to `false` to copy SDC js files to their destination as-is, without bundling.

#### minify

`boolean` - Default: `true`

Set to `false` to skip minification of SDC js in `build`. SDC js is never minified in `dev`.

#### format

`'es' | 'iife' | 'cjs' | 'umd'` - Default: `'es'`

Output format for SDC js.

:::

## All Options (with defaults)

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  rolldown: {
    inputOptions: {
      transform: { target: 'es2022' },
    },
    outputOptions: {
      format: 'iife',
      // minify and sourcemap depend on dev/build, see Defaults
    },
    plugins: [],
    sdcOptions: {
      bundle: true,
      minify: true,
      format: 'es',
    },
  },
});
```

::: tip Coming from bldr v2?
A `rollup` key still works, with a warning. See [Upgrading to bldr v3](/upgrading#rollup-is-now-rolldown).
:::
