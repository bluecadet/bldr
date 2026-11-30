import { bldrLocalConfig } from '@bluecadet/bldr/config';

// Local overrides apply to `dev` only, never `build`.
export default bldrLocalConfig({
  css: [{ src: 'src/*.css', dest: 'dist-local/' }],
});
