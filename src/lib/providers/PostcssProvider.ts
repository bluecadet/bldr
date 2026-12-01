import { ProcessAsset } from '../@types/configTypes.js';
import { BldrConfig } from '../BldrConfig.js';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { logError, logPostCssErrorMessage, logSuccess } from '../utils/loggers.js';
import { ensureDirectory } from '../utils/ensureDirectory.js';
import { checkOutputPath } from '../utils/checkOutputPath.js';

// Whitespace, comments, and the statements CSS allows before style rules: @charset, @import,
// and statement-form @layer (`@layer a, b;`, never a `@layer x { ... }` block).
const LEADING_IMPORTS = /^(?:\s+|\/\*[\s\S]*?\*\/|@(?:charset|import)\b[^;]*;|@layer\b[^;{]*;)*/;


export class PostcssProvider {

  /**
   * @property null|object
   * Chokidar instance
   */
  private bldrConfig!: BldrConfig;

  /**
   * @property null|Class PostcssProvider
   * Singleton instance of PostcssProvider
   */
  public static _instance: PostcssProvider;

  /**
   * @property string
   * PostcssProvider notice
   */
  public notice!: string;

  /**
   * @property null|object
   * Postcss instance
   */
  private postcss: any;

  /**
   * @property null|object
   * Postcssrc instance
   */
  private postcssrc: any;


  constructor() {

    if (PostcssProvider._instance) {
      return PostcssProvider._instance;
    }

    PostcssProvider._instance = this;

  }


  /**
   * @method initialize
   * @description Initializes the PostcssProvider
   * @returns {Promise<void>}
   * @memberof PostcssProvider
   */
  async initialize() {
    const require = createRequire(import.meta.url);
    this.bldrConfig = BldrConfig._instance;
    this.postcss = require('postcss');
    this.postcssrc = require('postcss-load-config');
    this.notice = 'PostcssProvider initialized';
  }


  /**
   * @method buildProcessBundle
   * @description Builds the process bundle for postcss
   * @returns {Promise<void>}
   * @memberof PostcssProvider
   */
  async buildProcessBundle(): Promise<void> {
    await this.buildProcessAssetGroupsBundle();

    if ( this.bldrConfig.sdcProcessAssetGroups?.css ) {
      for (const asset of Object.keys(this.bldrConfig.sdcProcessAssetGroups.css)) {
        await this.buildAssetGroup(this.bldrConfig.sdcProcessAssetGroups.css[asset]);
      }  
    }

    
  }


  /**
   * @method buildProcessAssetGroupsBundle
   * @description Builds the asset groups bundle for postcss
   * @returns {Promise<void>}
   * @memberof PostcssProvider
   */
  async buildProcessAssetGroupsBundle(): Promise<void> {
    if ( this.bldrConfig.processAssetGroups?.css ) {
      for (const asset of Object.keys(this.bldrConfig.processAssetGroups.css)) {
        await this.buildAssetGroup(this.bldrConfig.processAssetGroups.css[asset]);
      }
    }
  }


  /**
   * @method buildAssetGroup
   * @description Builds the asset group for postcss
   * @param {ProcessAsset} assetGroup
   * @returns {Promise<void>}
   * @memberof PostcssProvider
   */
  /**
   * @description Read a css source, wrapping SDC files with `sdc.css.prepend` / `append` contents.
   * Throws if a listed file is missing, which fails the build like any other css error.
   */
  #readSource(src: string): string {
    const source = fs.readFileSync(src, 'utf8');
    const wrap   = this.bldrConfig.userConfig?.sdc?.css;
    const isSDC  = Boolean(this.bldrConfig.sdcProcessAssetGroups?.css?.[path.relative(process.cwd(), src)]);

    if ( !wrap || !isSDC ) {
      return source;
    }

    const read = (files: string[] = []) => files.map((file) => fs.readFileSync(path.resolve(file), 'utf8'));

    // @charset/@layer/@import must stay first or import plugins skip them, so prepend after them
    const head = source.match(LEADING_IMPORTS)?.[0] ?? '';
    return [head, ...read(wrap.prepend), source.slice(head.length), ...read(wrap.append)].join('\n');
  }


  async buildAssetGroup(assetGroup: ProcessAsset) {

    const start             = Date.now();
    const {src, dest}       = assetGroup;
    const fileName          = path.basename(src);
    const fileBase          = path.basename(src, path.extname(src));
    const writeFileName     = `${fileBase}.css`;
    const mapOpts           = this.bldrConfig.isDev ? { inline: false }: false;
    const toBailOrNotToBail = this.bldrConfig.isDev ? {} : { throwError: true, exit: true };
    
    const ctx = {
      bldrEnv: this.bldrConfig.isDev ? 'dev' : 'build',
      cli: this.bldrConfig.cliArgs,
    };

    const postCSSConfig = await this.postcssrc(ctx);

    try {

      const fileContent = this.#readSource(src);

      // Run postcss process
      const postCssResult = await this.postcss(postCSSConfig.plugins).process(fileContent, {
        syntax: postCSSConfig.options?.syntax ?? this.bldrConfig.bldrSettings.syntax,
        from:   src,
        to:     writeFileName,
        map:    postCSSConfig.options?.map ?? mapOpts,
      });
  
      // Check if postCssResult contains css
      if ( !postCssResult?.css ) {
        logError(`postcss`, `${fileName} does not contain css, generated blank file`);
      }

      // Check if destination directory exists, make it if not
      await ensureDirectory(dest);
  
      // Write the file to the destination
      try {
        checkOutputPath(path.join(dest, writeFileName));
        fs.writeFileSync(path.join(dest, writeFileName), postCssResult.css);
      } catch (err) {
        // Error if can't write file
        process.exitCode = 1;
        logError(`postcss`, `error writing ${fileName} to ${dest}`, {});
        logError(`postcss`, `${err}`, toBailOrNotToBail);
        return false;
      }
  
      // Write maps
      if ( mapOpts ) {
        if (postCssResult.map) {
          try {
            checkOutputPath(`${path.join(dest, writeFileName)}.map`);
            fs.writeFileSync(`${path.join(dest, writeFileName)}.map`, postCssResult.map.toString())
          } catch (err) {
            // Error if can't write file
            process.exitCode = 1;
            logError(`postcss`, `error writing ${fileName} map file to ${dest}`, {});
            logError(`postcss`, `${err}`, toBailOrNotToBail);
            return false;
          }
        }
      }
  
      // Clock the time it took to process     
      const stop = Date.now();
  
      // Log success message
      logSuccess('postcss', `${fileName} processed`, ((stop - start) / 1000));
  
      // All done
      return true;
  
    } catch(err: any) {
      // Exit code only matters for `dev --once`; watch keeps running.
      process.exitCode = 1;

      if ( err?.file ) {
        // Postcss error messaging
        logPostCssErrorMessage(err, {});
      } else {
        // General error caught
        logError(`postcss`, `General error:`, {});
        logError(`postcss`, `${err}`, toBailOrNotToBail);
      }
  
      // Allow process to continue if watch is running
      if ( this.bldrConfig.isDev ) {
        return false;
      }
  
      process.exit(1);
  
    }
  }
}