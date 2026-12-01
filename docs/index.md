---
layout: home

hero:
  name: bldr
  text: A Task Runner with opinions.
  tagline: One config builds the css, sass, and js for Drupal, WordPress, and Craft themes, and reloads the browser while you work.
  actions:
    - theme: brand
      text: Get started →
      link: /usage/installation
    - theme: alt
      text: Upgrading to v3
      link: /upgrading
    - theme: alt
      text: GitHub ↗
      link: https://github.com/bluecadet/bldr

features:
  - title: One config, every destination
    details: List each css, sass, and js source with where it should land. A theme, an admin stylesheet, and a plugin can all build from the same <code>bldr.config.js</code>, and <code>env</code> lets you build just one of them.
    link: /config/general-configuration
    linkText: General configuration
  - title: Drupal SDC components built in place
    details: Point <code>sdc.directory</code> at your components. Each component's <code>assets</code> folder builds next to its <code>.component.yml</code>, and shared files like breakpoints get added to every component's css for you.
    link: /config/sdc
    linkText: SDC configuration
  - title: Built for CMS themes, not apps
    details: Most build tools assume a JavaScript app with one entry point. A Drupal or WordPress theme is different&#58; dozens of separate stylesheets and scripts, each with its own destination, served by PHP rather than a dev server. bldr builds those files where your CMS expects them.
    link: /examples
    linkText: Examples
---

## 💪 bldr v3

bldr v3 is _technically_ in alpha, but it's ready to use. Install it with the `@next` tag:

```bash
npm i -D @bluecadet/bldr@next
```

### New features

- [`onChange`](/config/dev-configuration#onchange) runs your own lint or format command (or a function) on each file you save in `bldr dev`.
- [`sdc.css.prepend` and `sdc.css.append`](/config/sdc#shared-css-sdc-css) add shared css files, like breakpoints, to every SDC component's css. List them once in your config instead of adding an `@import` to every component.

### Breaking changes

- [Node 22.22 or later](/upgrading#node-22-22-or-later) is required.
- [Linting was removed](/upgrading#linting-was-removed): bldr no longer runs ESLint, Stylelint, or Biome, and `bldr lint` exits with an error.
- [Rolldown replaces both esbuild and Rollup](/upgrading#rollup-is-now-rolldown). Rename the `rollup` config key to `rolldown`. JS now targets ES2022 by default.
- [The `sassConfig` option was removed](/upgrading#sass). Sass always uses its modern API.

### Upgrading

Upgrading from bldr v2? See [Upgrading to bldr v3](/upgrading) for every change and how to update your config.

_Looking for v2? Browse the [bldr v2 docs](/v2/)._
