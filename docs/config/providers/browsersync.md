---
outline: deep
---

# Browsersync

Configuration options for [Browsersync](https://browsersync.io/)

The `browsersync` key in bldrConfig has the following options:

## Options

### disable

`boolean | null` - Default: `false`

Set to `true` to prevent a browsersync instance from being created when running `dev`. Browsersync runs unless this is set.

### instanceName

`string` - Default: `bldr-` plus a random number

Name of the instance that gets created when Browsersync instance is created. Useful if you ever need to access the browsersync instance externally. See [browsersync.create](https://browsersync.io/docs/api#api-create)


### Browsersync Options

The `browsersync` object will be passed to the browersync instance, so any of the [options provided by browsersync](https://browsersync.io/docs/options) can be added. 

#### To proxy your local dev env:

The proxy url is usually different for each developer, so set it in [`bldr.local.config.js`](/config/local-config):

```js
import { bldrLocalConfig } from '@bluecadet/bldr/config';

export default bldrLocalConfig({
  browsersync: {
    proxy: 'https://[LOCAL-DEV-DOMAIN]'
  }
});
```

## All Options (with defaults)
```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  browsersync: {
    disable: false,
    instanceName: 'bldr-123', // random number by default
    // ...additional browsersync options
  },
})
```