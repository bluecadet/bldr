import { bldrConfig } from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [{ src: 'src/*.css', dest: 'dist/' }],
  browsersync: { disable: true },
});
