import { bldrLocalConfig } from '@bluecadet/bldr/config';

export default bldrLocalConfig({
  browsersync: {
    port: 3000,
    proxy: 'https://example.ddev.site/',
  },
});
