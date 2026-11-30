import chokidar from 'chokidar';
import { BldrConfig } from '../BldrConfig.js';
import path from 'node:path';
import { RolldownProvider } from './RolldownProvider.js';
import { PostcssProvider } from './PostcssProvider.js';
import { SassProvider } from './SassProvider.js';
import { BrowsersyncProvider } from './BrowsersyncProvider.js';
import { logAction, logGrayText } from '../utils/loggers.js';
import { EslintProvider } from './EslintProvider.js';
import { StylelintProvider } from './StylelintProvider.js';
import { BiomeProvider } from './BiomeProvider.js';

export class ChokidarProvider {

  /**
   * @property null|object
   * Chokidar instance
   */
  public watcher: any = null;
  private bldrConfig: BldrConfig;
  private Rolldown: RolldownProvider;
  private Postcss: PostcssProvider;
  private Sass: SassProvider;
  private Browsersync: BrowsersyncProvider;
  private EsLint: EslintProvider;
  private Stylelint: StylelintProvider;
  private Biome: BiomeProvider;
  private isSDCFile: boolean = false;
  private SDCAssetDepBuildMessage: string = '[building sdc dependency assets]';
  private SDCAssetDepDoneMessage: string = '[building sdc asset]';


  constructor() {
    this.Browsersync = new BrowsersyncProvider();
    this.bldrConfig  = BldrConfig._instance;
    this.Postcss     = PostcssProvider._instance;
    this.Sass        = SassProvider._instance;
    this.Rolldown    = RolldownProvider._instance;
    this.EsLint      = EslintProvider._instance;
    this.Stylelint   = StylelintProvider._instance;
    this.Biome       = BiomeProvider._instance;
  }


  /**
   * @method initialize
   * @description Initializes the ChokidarProvider
   * @returns {Promise<void>}
   * @memberof ChokidarProvider
   */
  async initialize() {

    await this.Browsersync.initialize();

    // Initialize the watcher
    this.watcher = chokidar.watch(this.bldrConfig.chokidarWatchArray, {
      ignored: (path) => {
        if ( path.endsWith('.map') || path.includes('node_modules') ) {
          return true;
        }

        // Ignore dest files
        let isDestPath = false;

        this.bldrConfig.chokidarIgnorePathsArray.forEach((destPath) => {
          if (this.#isChildOfDir(path, destPath)) {
            isDestPath = true;
          }
        });

        return isDestPath;
      },
      ignoreInitial: true,
    });

    this.watcher.once('ready', () => {
      console.log(``);
      console.log(`-------------------------------------------`);
      logAction('bldr', '💪 Ready and waiting for changes!');
      console.log(`-------------------------------------------`);
      console.log(``);

      this.Browsersync.bootstrap();
    });

    this.watcher.on('add', (filepath: string) => {
      this.#addFile(filepath);
    });

    this.watcher.on('unlink', () => {
      this.#unlinkFile();
    });

    this.watcher.on('change', (filepath: string) => {
      this.#changeFile(filepath);
    });
      
  }

  /**
   * @method #changeFile
   * @description Handles file changes in Chokidar
   * @param {string} filepath - The path to the file that changed
   * @returns {Promise<void>}
   * @memberof ChokidarProvider
   */
  async #changeFile(filepath: string) {

    const ext = path.extname(filepath).replace('.', '');

    // Reload if extension is in the reloadExtensions array
    if ( this.bldrConfig.reloadExtensions.includes(ext) ) {
      this.Browsersync.reload();
      return;
    }

    this.#checkIsSDCFile(filepath);

    // Ignore files that are SDC files but are not in the SDC asset subdirectory
    if ( this.isSDCFile && !path.dirname(filepath).endsWith(this.bldrConfig.sdcAssetSubDirectory) ) {
      return;
    }

    // Process css files
    if ( (ext === 'css') || (ext === 'pcss') ) {
      await this.Stylelint.lintFile(filepath);

      if ( this.isSDCFile && this.bldrConfig.sdcProcessAssetGroups.css?.[filepath] ) {
        if ( this.bldrConfig?.sdcAssetDependencies?.css || this.bldrConfig?.sdcAssetDependencies?.sass ) {
          logGrayText(this.SDCAssetDepBuildMessage);
          if ( this.bldrConfig?.sdcAssetDependencies?.css ) {
            for (const dep in this.bldrConfig.sdcAssetDependencies.css) {
              await this.Postcss.buildAssetGroup(this.bldrConfig.sdcAssetDependencies.css[dep]);
            }
          }
          if ( this.bldrConfig?.sdcAssetDependencies?.sass ) {
            for (const dep in this.bldrConfig.sdcAssetDependencies.sass) {
              await this.Sass?.buildAssetGroup(this.bldrConfig.sdcAssetDependencies.sass[dep]);
            }
          }
          logGrayText(this.SDCAssetDepDoneMessage);
        }
        await this.Postcss.buildAssetGroup(this.bldrConfig.sdcProcessAssetGroups.css[filepath]);
      } else if ( this.bldrConfig.processAssetGroups.css?.[filepath] ) {
        await this.Postcss.buildAssetGroup(this.bldrConfig.processAssetGroups.css[filepath]);
      } else {
        await this.Postcss.buildProcessAssetGroupsBundle();
      }

      this.Browsersync.reloadCSS();
      return;
    }

    // Process sass files
    if ( (ext === 'sass' || ext === 'scss') && this.Sass ) {
      await this.Stylelint.lintFile(filepath);
      
      if ( this.isSDCFile && this.bldrConfig.sdcProcessAssetGroups.sass?.[filepath] ) {
        if ( this.bldrConfig?.sdcAssetDependencies?.css || this.bldrConfig?.sdcAssetDependencies?.sass ) {
          logGrayText(this.SDCAssetDepBuildMessage);
          if ( this.bldrConfig?.sdcAssetDependencies?.css ) {
            for (const dep in this.bldrConfig.sdcAssetDependencies.css) {
              await this.Postcss.buildAssetGroup(this.bldrConfig.sdcAssetDependencies.css[dep]);
            }
          }
          if ( this.bldrConfig?.sdcAssetDependencies?.sass ) {
            for (const dep in this.bldrConfig.sdcAssetDependencies.sass) {
              await this.Sass?.buildAssetGroup(this.bldrConfig.sdcAssetDependencies.sass[dep]);
            }
          }
          logGrayText(this.SDCAssetDepDoneMessage);
        }
        await this.Sass.buildAssetGroup(this.bldrConfig.sdcProcessAssetGroups.sass[filepath]);
      } else if ( this.bldrConfig.processAssetGroups.sass?.[filepath] ) {
        await this.Sass.buildProcessBundle();
      } else {
        await this.Sass.buildProcessAssetGroupsBundle();
      }

      this.Browsersync.reloadCSS();
      return;
    }

    // Process js files
    if ( (ext === 'js' || ext === 'ts') && this.Rolldown ) {

      await this.EsLint.lintFile(filepath);
      await this.Biome.lintFile(filepath);

      if ( this.isSDCFile && this.bldrConfig.sdcProcessAssetGroups.js?.[filepath] ) {
        if ( this.bldrConfig?.sdcAssetDependencies?.js ) {
          logGrayText(this.SDCAssetDepBuildMessage);
          for (const dep in this.bldrConfig.sdcAssetDependencies.js) {
            await this.Rolldown.buildAssetGroup(this.bldrConfig.sdcAssetDependencies.js[dep]);
          }
          logGrayText(this.SDCAssetDepDoneMessage);
        }
        await this.Rolldown.buildAssetGroup(this.bldrConfig.sdcProcessAssetGroups.js[filepath], true);
      } else if ( this.bldrConfig.processAssetGroups.js?.[filepath] ) {
        await this.Rolldown.buildAssetGroup(this.bldrConfig.processAssetGroups.js[filepath]);
      } else {
        // An imported module changed: rebuild every entry, since any of them may include it
        await this.Rolldown.buildProcessBundle();
      }

      this.Browsersync.reloadJS();
      return;
    }

    return; 
  }


  /**
   * @method #addFile
   * @description Handles file additions in Chokidar
   * @param {string} filepath - The path to the file that was added
   * @returns {Promise<void>}
   * @memberof ChokidarProvider
   */
  async #addFile(filepath: string) {
    await this.bldrConfig.rebuildConfig();
    await this.#changeFile(filepath);
  }


  /**
   * @method #unlinkFile
   * @description Handles file deletions in Chokidar
   * @param {string} filepath - The path to the file that was deleted
   * @returns {Promise<void>}
   * @memberof ChokidarProvider
   */
  async #unlinkFile() {
    await this.bldrConfig.rebuildConfig();
  }


  /**
   * @method #checkIsSDCFile
   * @description Checks if the file is an SDC file
   * @param {string} filepath - The path to the file
   * @returns {boolean}
   * @memberof ChokidarProvider
   */
  #checkIsSDCFile(filepath: string): boolean {
    this.isSDCFile = false;

    if ( this.bldrConfig?.sdcPaths ) {
      for (const file of this.bldrConfig.sdcPaths) {
        if (this.#isChildOfDir(filepath, file)) {
          this.isSDCFile = true;
          break;
        }
      }
    }

    return this.isSDCFile;
  }


  /**
   * @method #isChildOfDir
   * @description Checks if the file is a child of the directory
   * @param {string} filepath - The path to the file
   * @param {string} dir - The directory to check against
   * @returns {boolean}
   * @memberof ChokidarProvider
   */
  #isChildOfDir(filepath: string, dir: string): boolean {
    const relativePath = path.relative(dir, filepath);
    return (relativePath && !relativePath.startsWith('..') && !path.isAbsolute(relativePath)) ? true : false;
  }

}