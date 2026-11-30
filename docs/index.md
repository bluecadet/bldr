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
  - icon: 🎯
    title: One config, every destination
    details: List each css, sass, and js source with where it should land. A theme, an admin stylesheet, and a plugin can all build from the same <code>bldr.config.js</code>, and <code>env</code> lets you build just one of them.
    link: /config/general-configuration
    linkText: General configuration
  - icon: 🧩
    title: Drupal components built in place
    details: Point <code>sdc.directory</code> at your components. Each component's <code>assets</code> folder builds next to its <code>.component.yml</code>, and shared files like breakpoints get added to every component's css for you.
    link: /config/sdc
    linkText: SDC configuration
  - icon: ✅
    title: Your linter, on every save
    details: bldr doesn't lint. Give <code>onChange</code> your linter's command and it runs on each file you save, just before that file rebuilds.
    link: /config/dev-configuration#onchange
    linkText: onChange
---

## Install

```bash
npm i -D @bluecadet/bldr
```

Requires Node 22.22 or later. Upgrading from bldr v2? See [Upgrading to bldr v3](/upgrading), or browse the [bldr v2 docs](/v2/).

## A production build

A Drupal theme with SDC components:

```console
$ npx bldr build
[sass]       theme.scss processed 0.013s
[sass]       hero.scss processed 0.002s
[postcss]    main.css processed 0.028s
[postcss]    card.css processed 0.001s
[postcss]    promo.css processed 0.001s
[rolldown]   main.js processed 0.048s
[rolldown]   card.js processed 0.001s
[bldr]       ✨ Build complete ✨ 0.052s
```

## Built for CMS themes, not apps

Most build tools assume a JavaScript app with one entry point. A Drupal or WordPress theme is different: dozens of separate stylesheets and scripts, each with its own destination, served by PHP rather than a dev server.

bldr builds those files where your CMS expects them. In `bldr dev`, [Browsersync](/config/providers/browsersync) proxies your local site, injects css changes without a reload, and reloads the page when js, Twig, or PHP files change.

## What's in the box

- ✓ **[PostCSS](/config/providers/postcss).** Your own `postcss.config.js` and plugins, applied to every css file.
- ✓ **[Dart Sass](/config/providers/sass).** Expanded with sourcemaps in dev, compressed for build.
- ✓ **[Rolldown](/config/providers/rolldown).** Bundles js with npm imports, targets ES2022, and minifies for build.
- ✓ **[Browsersync](/config/providers/browsersync).** Proxies your local site, with css injection and live reload.
- ✕ **Not for React or Vue apps.** Use your framework's own tooling for those.

## More tools from Bluecadet

- **[Launchpad](https://launchpad.bluecadet.com)**: keeps interactive installations running. Syncs content from your CMS, launches apps and restarts them if they crash.
- **[Preflight](https://preflight.bluecadet.com)**: Windows-first configuration management CLI for kiosks, signage, exhibit PCs, and other dedicated systems.
