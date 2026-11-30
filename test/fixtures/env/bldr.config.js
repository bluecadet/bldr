import { bldrConfig } from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [{ src: 'src/*.css', dest: 'dist/' }],
  env: {
    staging: {
      css: [{ src: 'src/*.css', dest: 'dist-staging/' }],
    },
  },
  eslint: { useEslint: false },
  browsersync: { disable: true },
});
