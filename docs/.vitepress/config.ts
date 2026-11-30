import { defineConfig } from 'vitepress'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: "Bldr",
  description: "Configurable Task Runner - @bluecadet/bldr",
  base: '/bldr/',
  // Always dark, no theme switcher
  appearance: 'force-dark',
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      {
        text: 'Usage',
        activeMatch: '^/usage/',
        items: [
          { text: 'Installation', link: '/usage/installation' },
          { text: 'Commands', link: '/usage/commands' },
          { text: 'Upgrading to bldr v3', link: '/upgrading' },
        ]
      },
      {
        text: 'Configuration',
        activeMatch: '^/config/',
        items: [
          { text: 'General Configuration', link: '/config/general-configuration' },
          { text: 'Dev Configuration', link: '/config/dev-configuration' },
          { text: 'SDC Configuration', link: '/config/sdc' },
          { text: 'Environment Configuration', link: '/config/env' },
          { text: 'Local Configuration', link: '/config/local-config' },
          {
            text: 'Providers',
            items: [
              { text: 'PostCSS', link: '/config/providers/postcss' },
              { text: 'Sass', link: '/config/providers/sass' },
              { text: 'Rolldown', link: '/config/providers/rolldown' },
              { text: 'Browsersync', link: '/config/providers/browsersync' },
            ]
          },
        ]
      },
      { text: 'Examples', link: '/examples' },
      { text: 'Upgrading', link: '/upgrading' },
      {
        text: 'v3',
        items: [
          { text: 'v3 (latest)', link: '/' },
          { text: 'v2', link: '/v2/' },
        ]
      },
    ],

    // Each version has its own sidebar; the most specific path wins.
    sidebar: {
      '/v2/': [
        {
          text: 'bldr v2',
          items: [
            { text: 'Home', link: '/v2/' },
            { text: 'Examples', link: '/v2/examples' },
          ]
        },
        {
          text: 'Usage',
          items: [
            { text: 'Installation', link: '/v2/usage/installation' },
            { text: 'Commands', link: '/v2/usage/commands' },
          ]
        },
        {
          text: 'Configuration',
          items: [
            { text: 'General Configuation', link: '/v2/config/general-configuration' },
            { text: 'Dev Configuation', link: '/v2/config/dev-configuration' },
            { text: 'Single Directory Component (SDC) Configuration', link: '/v2/config/sdc' },
            { text: 'Environment Configuation', link: '/v2/config/env' },
            {
              text: 'Providers',
              items: [
                { text: 'PostCSS', link: '/v2/config/providers/postcss' },
                { text: 'esbuild', link: '/v2/config/providers/esbuild' },
                { text: 'Rollup', link: '/v2/config/providers/rollup' },
                { text: 'ESLint', link: '/v2/config/providers/eslint' },
                { text: 'Stylelint', link: '/v2/config/providers/stylelint' },
                { text: 'Biome', link: '/v2/config/providers/biome' },
                { text: 'Sass', link: '/v2/config/providers/sass' },
                { text: 'Browsersync', link: '/v2/config/providers/browsersync' },
              ]
            },
            { text: 'Local Configuration', link: '/v2/config/local-config' },
            { text: 'Bldr Provided ESLint Config', link: '/v2/config/eslint-bldr-instance' },
          ]
        },
      ],

      '/': [
        {
          text: 'Usage',
          items: [
            { text: 'Installation', link: '/usage/installation' },
            { text: 'Commands', link: '/usage/commands' },
            { text: 'Upgrading to bldr v3', link: '/upgrading' },
          ]
        },
        {
          text: 'Configuration',
          items: [
            { text: 'General Configuration', link: '/config/general-configuration' },
            { text: 'Dev Configuration', link: '/config/dev-configuration' },
            { text: 'Single Directory Component (SDC) Configuration', link: '/config/sdc' },
            { text: 'Environment Configuration', link: '/config/env' },
            {
              text: 'Providers',
              items: [
                { text: 'PostCSS', link: '/config/providers/postcss' },
                { text: 'Sass', link: '/config/providers/sass' },
                { text: 'Rolldown', link: '/config/providers/rolldown' },
                { text: 'Browsersync', link: '/config/providers/browsersync' },
              ]
            },
            { text: 'Local Configuration', link: '/config/local-config' },
          ]
        },
      ],
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/bluecadet/bldr' }
    ]
  }
})
