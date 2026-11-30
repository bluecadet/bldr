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

## Network access

By default, Browsersync listens on every network interface. That's what makes its "External" URL work for testing on a phone or another computer, but it also means anyone on the same network (an office, a café) can:

- browse your local site through the proxy
- open the Browsersync control panel on port `3001`, and use it to reload, scroll, click, and fill in forms in every browser connected to `bldr dev`

To keep Browsersync on your own machine, set `listen` and turn off the control panel. These are per-developer choices, so they usually belong in [`bldr.local.config.js`](/config/local-config):

```js
import { bldrLocalConfig } from '@bluecadet/bldr/config';

export default bldrLocalConfig({
  browsersync: {
    proxy: 'https://my-site.ddev.site',
    listen: 'localhost', // only this machine can connect
    ui: false,           // no control panel on port 3001
  },
});
```

With `listen: 'localhost'`, the External URL stops working, so remove it when you need to test on another device.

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