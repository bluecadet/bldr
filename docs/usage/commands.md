---
outline: deep
---

# Commands

## Version

```bash
$ bldr --version  # or -v
```

Prints the installed bldr version.


## Interactive Config Setup

```bash
$ bldr init
```

Running `init` will run a simple interactive config setup.


## Dev Mode

```bash
$ bldr dev
```

Running `dev` watches your files and rebuilds css, sass, and js as they change. JS is bundled with Rolldown without minification and with sourcemaps. Additionally:
- a browsersync instance will be created. Edit `bldr.local.config.js` to add [browsersync options](https://browsersync.io/docs/options) as needed.
  - Setting `browsersync.disable` to true in the config will prevent browsersync from starting
- css changes will be auto-injected
- js changes will reload the page, in addition to files with extensions set in the `reloadExtensions` config key array
- if [`onChange`](/config/dev-configuration#onchange) is set, it runs on each changed css/sass/js file before that file is rebuilt

### Dev Mode Command Options

#### env

```bash
$ bldr dev --env=some_key  # or -e some_key
```

If the `env` object is setup in config, you can run a command with `--env=env_key_name` to run that config setup. See [env config](/config/env) for more info


#### once

```bash
$ bldr dev --once  # or -o
```

Running the `once` flag will run a single build of all assets using the `dev` settings, then exit. The exit code is `1` if any file failed to build.


#### start

```bash
$ bldr dev --start  # or -s
```

Running `bldr dev -s` will run a single build of all assets before starting up browsersync and watch tasks. By default, `bldr dev` does not do this.


## Build Mode

```bash
$ bldr build
```

Running `build` will run postcss, sass, and Rolldown with minification. The build stops with exit code `1` on the first error.

### Build Mode Command Options

#### env

```bash
$ bldr build --env=some_key  # or -e some_key
```

If the `env` object is setup in config, you can run a command with `--env=env_key_name` to run that config setup. See [env config](/config/env) for more info.


## Linting

`bldr lint` was removed in bldr v3 and now exits with an error. Run your linter directly, for example in `package.json`:

```json
{
  "scripts": {
    "lint": "biome check .",
    "build": "biome check . && bldr build"
  }
}
```

To lint or format each file as you save it, use [`onChange`](/config/dev-configuration#onchange).
