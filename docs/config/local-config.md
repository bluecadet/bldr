# Local Config

When running `dev`, bldr will look for a `bldr.local.config.js`. This file can be used to configure custom settings for your local development workflow. Effectively, you can use this file to overwrite settings in `bldr.config.js`.

All configuration should be created within a `bldr.local.config.js` file that exports the `bldrLocalConfig` method:

```js
import { bldrLocalConfig } from "@bluecadet/bldr/config";

export default bldrLocalConfig({
  // Configuration here
});
```


The local config is only read by `bldr dev`, and it is deep-merged over `bldr.config.js`: objects are merged key by key, and any other value (strings, arrays, functions) replaces the one in `bldr.config.js`.

Browsersync settings for your own machine usually belong here:

```js
import { bldrLocalConfig } from "@bluecadet/bldr/config";

export default bldrLocalConfig({
  browsersync: {
    proxy: 'https://my-site.ddev.site',
  },
});
```
