import { bldrConfig } from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [{ src: 'src/*.css', dest: 'dist/' }],
  eslint: { useEslint: false },
  browsersync: { disable: true },
});
