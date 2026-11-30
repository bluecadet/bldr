# Sass

Files in the `sass` config key are compiled with [Dart Sass](https://sass-lang.com/dart-sass/), using its modern API.

- `dev`: expanded output, with a sourcemap next to each css file.
- `build`: compressed output, no sourcemaps.

::: warning
There are no Sass options in bldr v3. The bldr v2 `sassConfig` key (and its `useLegacy` option) is ignored, with a warning.
:::
