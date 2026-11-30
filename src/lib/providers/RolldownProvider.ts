import { rolldown } from 'rolldown';
import type { InputOptions, OutputOptions } from 'rolldown';
import fs from 'node:fs';
import path from 'node:path';
import { BldrConfig } from '../BldrConfig.js';
import type { ProcessAsset } from '../@types/configTypes.js';
import { ensureDirectory } from '../utils/ensureDirectory.js';
import { checkOutputPath } from '../utils/checkOutputPath.js';
import { logAction, logError, logSuccess } from '../utils/loggers.js';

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

      // Generate in memory and write each file ourselves, so every output (the bundle, an external
      // sourcemap wherever sourcemapFileNames puts it, plugin-emitted assets) passes checkOutputPath.
      // This writes exactly what bundle.write() would.
      const bundle = await rolldown(input);
      let files;
      try {
        ({ output: files } = await bundle.generate(output));
      } finally {
        await bundle.close();
      }

      const outputs = files.map((item) => ({
        target: path.join(path.dirname(file), item.fileName),
        content: item.type === 'chunk' ? item.code : item.source,
      }));

      // Check everything before writing anything, so a refused path leaves no partial output
      for (const { target } of outputs) {
        await ensureDirectory(path.dirname(target));
        checkOutputPath(target);
      }
      for (const { target, content } of outputs) {
        fs.writeFileSync(target, content);
      }

      logSuccess('rolldown', `${filename} processed`, (Date.now() - start) / 1000);

    } catch (error) {
      // Exit code only matters for `dev --once`; watch keeps running, build bails.
      process.exitCode = 1;
      logError('rolldown', `${filename}: ${error}`, isDev ? {} : { exit: true, code: 1 });
    }
  }
}
