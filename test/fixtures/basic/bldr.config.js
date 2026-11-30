import { bldrConfig } from '@bluecadet/bldr/config';

export default bldrConfig({
  css: [{ src: 'src/css/*.css', dest: 'dist/css/' }],
  sass: [{ src: 'src/scss/*.scss', dest: 'dist/scss/' }],
  js: [{ src: 'src/js/*.js', dest: 'dist/js/' }],
  eslint: { useEslint: false },
  browsersync: { disable: true },
});
