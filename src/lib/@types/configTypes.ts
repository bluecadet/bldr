import type { InputOptions, ModuleFormat, OutputOptions, RolldownPluginOption } from "rolldown";


/**
 * @description Bldr configuration settings for bldr.config.js
 */
export interface ConfigSettings {
  css?: AssetObjects;
  js?: AssetObjects;
  sass?: AssetObjects;
  watchPaths?: string[];
  reloadExtensions?: string[];
  env?: EnvObject;
  sdc?: BldrSDCSettings;
  rolldown?: BldrRolldownSettings;
  /** @deprecated renamed to `rolldown` in bldr v3 */
  rollup?: BldrRollupSettings;
  /** @deprecated bldr v3 uses Rolldown for dev builds; esbuild options are ignored */
  esBuild?: unknown;
  /** Runs in `bldr dev` before a changed css/sass/js file is rebuilt, e.g. to lint or format it. */
  onChange?: OnChangeHook;
  /** @deprecated linting was removed in bldr v3; run eslint yourself */
  eslint?: unknown;
  /** @deprecated linting was removed in bldr v3; use biome */
  stylelint?: unknown;
  /** @deprecated linting was removed in bldr v3; run biome from npm scripts or `onChange` */
  biome?: unknown;
  /** @deprecated Sass always uses the modern API in bldr v3 */
  sassConfig?: unknown;
  browsersync?: browsersyncSettings;
}


/**
 * @description AssetObject for process objects
 */
export interface AssetObject {
  /**
   * @description Path to source file(s). Can be a glob pattern.
   */
  src: string;

  /**
   * @description Path for files to be copied to.
   */
  dest: string;
}


export interface AssetObjects extends Array<AssetObject> {}


export interface EnvObject {
  /**
   * @description key is the environment name that is called in cli.
   */
  [key: string]: EnvObjectConfig;
}


export interface EnvObjectConfig {
  /**
   * @description CSS Paths
   */
  css?: AssetObjects[];
  /**
   * @description JS Paths
   */
  js?: AssetObjects[];
}



export interface PostCSSSettings {
  /**
   * @description PostCssPlugins
   */
  plugins?: [string, any][];

  /**
   * @description Override PostCssPlugins native to bldr
   */
  overridePlugins?: boolean;
}



export interface BldrRolldownSettings {
  /**
   * @description Rolldown input options: https://rolldown.rs/reference/Interface.InputOptions
   * `input` is set by bldr. Default: `{ transform: { target: 'es2022' } }`.
   * Lower the JS target with `transform.target` (e.g. 'es2015'); below ES2015 needs a SWC/Babel plugin.
   */
  inputOptions?: InputOptions;

  /**
   * @description Rolldown output options: https://rolldown.rs/reference/Interface.OutputOptions
   * `file` is set by bldr. Defaults: `format: 'iife'`; `minify` on for build, off for dev;
   * `sourcemap` on for dev, off for build.
   */
  outputOptions?: OutputOptions;

  /**
   * @description Rolldown or Rollup plugins, added after any `inputOptions.plugins`.
   */
  plugins?: RolldownPluginOption;

  /**
   * @description options for single directory component (SDC) js
   */
  sdcOptions?: BldrSDCRolldownSettings;
}


export interface BldrSDCRolldownSettings {
  /**
   * @description set to false to copy SDC js files instead of bundling them. Default: true
   */
  bundle?: boolean;

  /**
   * @description set to false if SDC files should not be minified in build. Default: true
   */
  minify?: boolean;

  /**
   * @description output format for SDC js. Default: 'es'
   */
  format?: ModuleFormat;
}


/**
 * @deprecated bldr v3 bundles with Rolldown. Rename `rollup` to `rolldown`; `inputPlugins` becomes
 * `plugins`. Babel, SWC, and Terser options are no longer used.
 */
export interface BldrRollupSettings {
  inputOptions?: InputOptions;
  inputPlugins?: RolldownPluginOption;
  outputOptions?: OutputOptions;
  outputPlugins?: OutputOptions['plugins'];
  sdcOptions?: BldrSDCRolldownSettings;
  useTerser?: boolean;
  [removed: string]: unknown;
}
  




/**
 * @description Called in `bldr dev` watch mode before bldr rebuilds a changed css/sass/js file.
 * - string: a shell command; the changed file's quoted absolute path is appended, e.g.
 *   `'npx @biomejs/biome check --write'`
 * - function: called with the changed file's absolute path; may return a promise.
 * Failures are logged and never block the rebuild.
 */
export type OnChangeHook = string | ((filepath: string) => void | Promise<void>);



export interface BldrSDCSettings {
  /**
   * @description Path to single directory components or array of paths
   */
  directory: string | string[];

  /**
   * @description Name of the directory within an SDC component where asset files (css/js) are located. Default is `assets`
   */
  assetSubDirectory: string;

  /**
   * @description Additional asset dependencies that should be rebuilt when an SDC file is changed.
   */
  assetDependencies?: {
    css?: Array<AssetObject>;
    js?: Array<AssetObject>;
    sass?: Array<AssetObject>;
  };

  /**
   * @description Files inlined into every SDC css/pcss file before postcss runs, e.g. shared
   * breakpoints or custom media so components don't each need an `@import` with a relative path.
   * Paths are relative to the project root. Contents are pasted as-is, so keep these files
   * self-contained (relative `@import`s inside them would resolve from the component).
   * Changing one of these files rebuilds all SDC css in `bldr dev`.
   */
  css?: {
    prepend?: string[];
    append?: string[];
  };
}


export interface browsersyncSettings {
  [key: string]: unknown;

  /**
   * @description set to false if browsersync should not be ran. Default: true
   */
  disable?: boolean;

  /**
   * @description browsersync instance name
   */
  instanceName?: string;
}


export type ProcessKey = 'css' | 'js' | 'sass';


export interface ProcessAssetGroup {
  css?: {[key: string]:ProcessAsset};
  js?: {[key: string]:ProcessAsset};
  sass?: {[key: string]:ProcessAsset};
}

export interface ProcessAsset {
  src: string;
  dest: string;
}





