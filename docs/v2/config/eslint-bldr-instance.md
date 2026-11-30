# Bldr Provided ESLint Config

::: warning bldr v2
These docs are for bldr v2. See the [latest docs](/) or [upgrading to bldr v3](/upgrading).
:::

To keep eslint versions inline with bldr, you can create a `eslint.config.js` file and import/export defineConfig from bldr's eslint version:

```js
import { defineConfig } from "@bluecadet/bldr/providers/eslint/config";

export default defineConfig([
  ...
]);
```