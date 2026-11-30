# Dev Configuration

The configuration options only apply when running `dev` and are all optional.


## `watchPaths`

By default, bldr will watch all files within the directory where `bldr.config.js` is located. To better tune what files should be watched, add a `watchPaths` key with an array of file paths. When added, *only* files _within_ these paths will trigger reload or processing:

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  watchPaths: [
    './web/theme',
    './web/admin',
  ]
})
```


## `reloadExtensions`

When running `bldr dev` you may want additional files or file types to trigger an automatic reload. To do this, add a `reloadExtensions` key as an array of extensions that should trigger a reload. Extension names should be text only, without a dot before the name ('twig', not '.twig').

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  reloadExtensions: [
    'twig', // note: twig not .twig
    'html',
    'php'
  ]
})
```

## `onChange`

Run a command or function on each css, pcss, sass, scss, js, or ts file you save during `bldr dev`, before bldr rebuilds it. Use it to lint or format files as you work. It does not run for `bldr dev --once` or `bldr build`.

### As a command

A string is run as a shell command from the project root, with the changed file's absolute path added to the end as one quoted argument:

```js
import {bldrConfig} from '@bluecadet/bldr/config';

export default bldrConfig({
  // saving card.css runs:
  // biome check --write --no-errors-on-unmatched "/abs/path/to/card.css"
  onChange: 'biome check --write --no-errors-on-unmatched',
})
```

The command only sees the file you saved, so it runs fast even in a large project.

- `--no-errors-on-unmatched` keeps Biome quiet on files it skips: types it doesn't support (like `.pcss`) and paths your `biome.json` excludes. Without it, saving those files logs an error.
- `biome` works as-is when you start bldr from an npm script (`npm run dev`), because npm puts `node_modules/.bin` on the `PATH`. If you run `bldr dev` directly, use `npx @biomejs/biome` instead.

The command's output is printed in the bldr log. If it exits with an error, bldr prints its output as a warning and still rebuilds the file.

### As a function

A function is called with the changed file's absolute path. It can be `async`; bldr waits for it before rebuilding the file:

```js
import {bldrConfig} from '@bluecadet/bldr/config';
import { ESLint } from 'eslint';

const eslint = new ESLint({ fix: true });

export default bldrConfig({
  onChange: async (filepath) => {
    if ( !/\.[jt]s$/.test(filepath) ) return;

    const results   = await eslint.lintFiles([filepath]);
    const formatter = await eslint.loadFormatter('stylish');
    await ESLint.outputFixes(results);
    console.log(await formatter.format(results));
  },
})
```

If the function throws, bldr logs the error as a warning and still rebuilds the file.

### How it runs

- Only one `onChange` runs per file at a time. Saves that land while it runs are handled once it finishes, so the latest version of the file is always checked and built. Different files run in parallel.
- A formatter that rewrites the file doesn't start a loop. When the rewrite actually changes the file, `onChange` runs once more on the new content, and the file is rebuilt once.
- While `onChange` is set, saving a file without changing its content (for example `touch`) does not rebuild it.
- On Windows, files whose path contains `%` are skipped by a command `onChange`, because `cmd.exe` would expand it. Use a function instead if you need those paths.

::: tip
`onChange` can go in [`bldr.local.config.js`](/config/local-config) instead, so each developer can choose their own editor-time checks.
:::
