---
outline: deep
---

# Upgrading to bldr v3

bldr v3 bundles js with Rolldown, removes linting, and adds [`onChange`](/config/dev-configuration#onchange) and [`sdc.css`](/config/sdc#shared-css-sdc-css). Most bldr v2 configs keep building: removed options are ignored with a warning instead of failing.

```bash
npm i -D @bluecadet/bldr@3
```

Then go through each section below that applies to your project. Run `bldr build` and read the warnings: each one names a config key to update.


## Node 22.22 or later

bldr v3 requires Node `22.22` or later. If you use ddev, set `nodejs_version` in `.ddev/config.yaml`.


## Linting was removed

bldr no longer runs ESLint, Stylelint, or Biome, and `bldr lint` exits with an error.

### Remove lint config

The `eslint`, `stylelint`, and `biome` keys are ignored, with a warning. Delete them from `bldr.config.js`.

### Update npm scripts

Replace `bldr lint` with your linter's own command:

```json
{
  "scripts": {
    "lint": "biome check .",
    "build": "biome check . && bldr build"
  }
}
```

### Install your linter

bldr no longer installs ESLint, Stylelint, or Biome. If your project uses one, add it to your own `devDependencies`, for example `npm i -D @biomejs/biome` or `npm i -D eslint`.

### ESLint config

`@bluecadet/bldr/providers/eslint/config` was removed. Install ESLint and import `defineConfig` from ESLint itself:

```js
// eslint.config.js
import { defineConfig } from 'eslint/config'; // [!code ++]
import { defineConfig } from '@bluecadet/bldr/providers/eslint/config'; // [!code --]

export default defineConfig([
  // ...
]);
```

### Lint while you work

To lint or format each file as you save it in `bldr dev`, use [`onChange`](/config/dev-configuration#onchange).

As a string, `onChange` is a command. bldr adds the saved file's path to the end of it, so your linter only checks that file:

```js
export default bldrConfig({
  // saving card.css runs:
  // biome check --write --no-errors-on-unmatched "/abs/path/to/card.css"
  onChange: 'biome check --write --no-errors-on-unmatched',
});
```

If you'd rather write a function, `onChange` can be one. It's called with the saved file's path, and can be `async`:

```js
export default bldrConfig({
  onChange: async (filepath) => {
    // lint or format filepath here
  },
});
```

See [onChange](/config/dev-configuration#onchange) for more, including an ESLint example.


## Rollup is now Rolldown

Rolldown bundles js in both `dev` and `build`, replacing Rollup (build) and esbuild (dev).

Rename the `rollup` key to `rolldown`. Until you do, bldr reads `rollup` and maps it with a warning (a `rolldown` key, if present, wins).

| bldr v2 `rollup` | bldr v3 `rolldown` |
| --- | --- |
| `inputOptions` | `inputOptions` |
| `inputPlugins` | `plugins` |
| `outputOptions` | `outputOptions` |
| `outputPlugins` | `outputOptions.plugins` |
| `useTerser: false` | `outputOptions.minify: false` |
| `sdcOptions` | `sdcOptions` (unchanged) |
| `useBabel`, `babelPluginOptions`, `useSWC`, `swcPluginOptions` | removed; see [Browser support](#browser-support) |
| `terserOptions` | removed; Rolldown minifies |
| `overrideInputPlugins`, `overrideOutputPlugins` | removed; bldr adds no plugins of its own |

The `esBuild` key is ignored, with a warning. Dev builds use the same `rolldown` settings as `build`.

See [Rolldown configuration](/config/providers/rolldown) for every option.

### Browser support

bldr v2 transpiled js with Babel (or SWC) using your project's Babel config, so output ranged from ES5 to untranspiled depending on that config. bldr v3 lowers syntax to **ES2022** by default, which every current browser supports.

If you need older browsers, lower the target (`es2015` is the oldest Rolldown supports):

```js
export default bldrConfig({
  rolldown: {
    inputOptions: {
      transform: { target: 'es2018' },
    },
  },
});
```

For ES5, add a Babel or SWC Rollup plugin to `rolldown.plugins`.

### Output format

Non-SDC js is still `iife` and SDC js is still `es`, as in bldr v2.

One exception: in bldr v2, setting `rollup.outputOptions` without a `format` replaced bldr's defaults, so `build` output `es`. bldr v3 merges your `outputOptions` over the defaults, so the same config now builds `iife`. If your scripts expect `es`, set `format: 'es'`.

### Dev output now matches build

`bldr dev` used esbuild, so dev and build js could differ. Both now use Rolldown with the same settings; only minification and sourcemaps differ. If something worked in `dev` but broke in `build` (or the reverse), it now behaves the same in both.

For example, SDC js was `iife` in bldr v2's `dev` (esbuild ignored `sdcOptions`) and `es` in `build`. It's now `es` in both, as set by `sdcOptions.format`.


## Sass

Sass always uses the modern API. The `sassConfig` key (and `useLegacy`) is ignored, with a warning.


## New in bldr v3

### `onChange`

Run a command or function on each changed css, sass, or js file in `bldr dev`, before it's rebuilt. See [onChange](/config/dev-configuration#onchange).

### `sdc.css.prepend` / `append`

If every component imports the same file, such as breakpoints:

```css
@import '../assets/css/breakpoints.css';
```

list it once in `sdc.css.prepend` and delete those `@import`s. See [Shared CSS](/config/sdc#shared-css-sdc-css).
