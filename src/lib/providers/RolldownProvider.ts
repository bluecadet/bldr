import { rolldown } from 'rolldown';
import type { InputOptions, OutputOptions, RolldownPlugin } from 'rolldown';
import fs from 'node:fs';
import path from 'node:path';
import { BldrConfig } from '../BldrConfig.js';
import type { ProcessAsset } from '../@types/configTypes.js';
import { ensureDirectory } from '../utils/ensureDirectory.js';
import { checkOutputPath } from '../utils/checkOutputPath.js';
import { logAction, logError, logSuccess } from '../utils/loggers.js';

/** Check every file Rolldown is about to write, wherever the final output options put it */
const guardOutputPaths: RolldownPlugin = {
  name: 'bldr:guard-output-paths',
  generateBundle: {
    order: 'post',
    async handler(options, bundle) {
      const dir = options.dir ?? path.dirname(options.file ?? '.');
      for (const fileName of Object.keys(bundle)) {
        const target = path.resolve(dir, fileName);
        await ensureDirectory(path.dirname(target));
        checkOutputPath(target);
      }
    },
  },
};

/**
 * Bundles js for both `dev` and `build`, so both produce the same code; only minify
 * and sourcemaps differ. Rolldown handles node resolution, commonjs, syntax lowering
 * (transform.target) and minification itself.
 */
export class RolldownProvider {

  public static _instance: RolldownProvider;
  private bldrConfig!: BldrConfig;

  constructor() {
    if ( RolldownProvider._instance ) {
      return RolldownProvider._instance;
    }

    RolldownProvider._instance = this;
  }


  async initialize() {
    this.bldrConfig = BldrConfig._instance;
  }


  /**
   * @description Build all js asset groups, then SDC js
   */
  async buildProcessBundle() {
    await this.buildProcessAssetGroupsBundle();

    const sdc = this.bldrConfig.sdcProcessAssetGroups?.js ?? {};
    for (const key of Object.keys(sdc)) {
      await this.buildAssetGroup(sdc[key], true);
    }
  }


  /**
   * @description Build all (non-SDC) js asset groups
   */
  async buildProcessAssetGroupsBundle() {
    const groups = this.bldrConfig.processAssetGroups?.js ?? {};
    for (const key of Object.keys(groups)) {
      await this.buildAssetGroup(groups[key]);
    }
  }


  /**
   * @description Bundle a single js entry to its dest directory
   */
  async buildAssetGroup({ src, dest }: ProcessAsset, isSDC = false) {
    const start    = Date.now();
    const isDev    = this.bldrConfig.isDev;
    const filename = path.basename(src);
    const file     = path.join(dest, filename);
    const config   = this.bldrConfig.rolldownConfig ?? {};
    const sdc      = config.sdcOptions ?? {};

    try {
      await ensureDirectory(dest);

      if ( isSDC && sdc.bundle === false ) {
        checkOutputPath(file);
        fs.copyFileSync(src, file);
        logAction('rolldown', `sdcOptions.bundle is false, copied ${filename}`);
        return;
      }

      const userInput = config.inputOptions ?? {};
      const input: InputOptions = {
        ...userInput,
        input: src,
        transform: { target: 'es2022', ...userInput.transform },
        plugins: [userInput.plugins, config.plugins],
      };

      const output: OutputOptions = {
        format: 'iife',
        sourcemap: isDev,
        minify: !isDev,
        ...config.outputOptions,
        file,
      };

      if ( isSDC ) {
        output.format = sdc.format ?? 'es';
        if ( isDev || sdc.minify === false ) output.minify = false;
      }

      // Last generateBundle hook: sees the final output options (after any plugin's outputOptions
      // hook) and every file about to be written, including external maps and plugin-emitted
      // assets. Throwing here stops bundle.write() before anything reaches disk, and plugins keep
      // their normal write lifecycle (writeBundle, closeBundle).
      output.plugins = [output.plugins, guardOutputPaths];

      const bundle = await rolldown(input);
      try {
        await bundle.write(output);
      } finally {
        await bundle.close();
      }

      logSuccess('rolldown', `${filename} processed`, (Date.now() - start) / 1000);

    } catch (error) {
      // Exit code only matters for `dev --once`; watch keeps running, build bails.
      process.exitCode = 1;
      logError('rolldown', `${filename}: ${error}`, isDev ? {} : { exit: true, code: 1 });
    }
  }
}
