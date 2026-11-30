import chokidar from 'chokidar';
import { BldrConfig } from '../BldrConfig.js';
import path from 'node:path';
import { RolldownProvider } from './RolldownProvider.js';
import { PostcssProvider } from './PostcssProvider.js';
import { SassProvider } from './SassProvider.js';
import { BrowsersyncProvider } from './BrowsersyncProvider.js';
import { logAction, logGrayText, logWarn } from '../utils/loggers.js';
import { exec, execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

// File types bldr rebuilds on change; `onChange` runs for these only
const REBUILD_EXTENSIONS = ['css', 'pcss', 'sass', 'scss', 'js', 'ts'];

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
  /** File content each onChange hook run left behind, keyed by absolute path */
  private hookResults = new Map<string, string | null>();
  /** Tail of each file's change queue, keyed by absolute path */
  private changeQueue = new Map<string, Promise<void>>();
  private SDCAssetDepBuildMessage: string = '[building sdc dependency assets]';
  private SDCAssetDepDoneMessage: string = '[building sdc asset]';


  constructor() {
    this.Browsersync = new BrowsersyncProvider();
    this.bldrConfig  = BldrConfig._instance;
    this.Postcss     = PostcssProvider._instance;
    this.Sass        = SassProvider._instance;
    this.Rolldown    = RolldownProvider._instance;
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
   * @method #runOnChange
   * @description Run the user's `onChange` hook (e.g. a linter/formatter) on a changed file.
   * Failures are reported but never block the rebuild.
   */
  async #runOnChange(filepath: string) {
    const hook = this.bldrConfig.userConfig?.onChange;
    if ( !hook ) return;

    const file = path.resolve(filepath);

    try {
      if ( typeof hook === 'function' ) {
        await hook(file);
      } else {
        const { stdout, stderr } = await this.#runHookCommand(hook, file);
        if ( stdout.trim() ) console.log(stdout.trimEnd());
        if ( stderr.trim() ) console.error(stderr.trimEnd());
      }
    } catch (error: any) {
      const output = `${error?.stdout ?? ''}${error?.stderr ?? ''}`.trim();
      logWarn('onChange', output || `${error}`);
    } finally {
      // Remember what the hook left behind so the change event from its own write is skipped
      this.hookResults.set(file, this.#readOrNull(file));
    }
  }


  /**
   * @method #runHookCommand
   * @description Run a string hook with the file path appended as data, never as shell syntax.
   */
  #runHookCommand(command: string, file: string) {
    if ( process.platform === 'win32' ) {
      // cmd.exe treats & | < > ^ literally inside double quotes, and Windows paths can't
      // contain ". Only %VAR% still expands, so refuse paths containing %.
      if ( file.includes('%') ) {
        return Promise.reject(new Error(`skipped ${file}: paths containing "%" can't be passed safely to cmd.exe`));
      }
      return execAsync(`${command} "${file}"`);
    }

    // POSIX: the path is a positional argument ("$1"), so the shell never parses it
    return execFileAsync('/bin/sh', ['-c', `${command} "$1"`, 'onChange', file]);
  }


  /**
   * @method #isHookEcho
   * @description True when a change event is just the onChange hook's own write: the file
   * still holds exactly what the hook left, and that content has already been rebuilt.
   * Stops hooks that always rewrite files from looping. Real edits change the content.
   */
  #isHookEcho(filepath: string): boolean {
    const file = path.resolve(filepath);
    return this.hookResults.has(file) && this.hookResults.get(file) === this.#readOrNull(file);
  }


  #isSDCCssWrapper(filepath: string): boolean {
    const wrap = this.bldrConfig.userConfig?.sdc?.css;
    const file = path.resolve(filepath);
    return [...(wrap?.prepend ?? []), ...(wrap?.append ?? [])].some((f) => path.resolve(f) === file);
  }


  #readOrNull(file: string): string | null {
    try {
      return fs.readFileSync(file, 'utf8');
    } catch {
      return null;
    }
  }


  /**
   * @method #changeFile
   * @description Queue a change: events for the same file run one at a time (hook, then
   * rebuild), so a slow onChange hook never overlaps itself or overwrites a newer save.
   * Each queued event re-checks against the previous hook's result, so a hook's own write
   * is skipped and a real edit still runs. Different files still build in parallel.
   */
  #changeFile(filepath: string): Promise<void> {
    const key  = path.resolve(filepath);
    const prev = this.changeQueue.get(key) ?? Promise.resolve();
    const run  = prev
      .then(() => this.#handleChange(filepath))
      .catch((error) => logWarn('bldr', `${error}`));

    this.changeQueue.set(key, run);
    run.then(() => {
      if ( this.changeQueue.get(key) === run ) this.changeQueue.delete(key);
    });

    return run;
  }


  /**
   * @method #handleChange
   * @description Handles a single file change: optional onChange hook, then rebuild
   * @param {string} filepath - The path to the file that changed
   */
  async #handleChange(filepath: string) {

    const ext = path.extname(filepath).replace('.', '');

    // Reload if extension is in the reloadExtensions array
    if ( this.bldrConfig.reloadExtensions.includes(ext) ) {
      this.Browsersync.reload();
      return;
    }

    const isSDCFile = this.#checkIsSDCFile(filepath);

    // Ignore files that are SDC files but are not in the SDC asset subdirectory
    if ( isSDCFile && !path.dirname(filepath).endsWith(this.bldrConfig.sdcAssetSubDirectory) ) {
      return;
    }

    if ( REBUILD_EXTENSIONS.includes(ext) ) {
      if ( this.#isHookEcho(filepath) ) return;
      await this.#runOnChange(filepath);
    }

    // Process css files
    if ( (ext === 'css') || (ext === 'pcss') ) {

      if ( isSDCFile && this.bldrConfig.sdcProcessAssetGroups.css?.[filepath] ) {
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
      } else if ( this.#isSDCCssWrapper(filepath) ) {
        // An sdc.css.prepend/append file is inlined into every SDC css file: rebuild them all
        await this.Postcss.buildProcessBundle();
      } else {
        await this.Postcss.buildProcessAssetGroupsBundle();
      }

      this.Browsersync.reloadCSS();
      return;
    }

    // Process sass files
    if ( (ext === 'sass' || ext === 'scss') && this.Sass ) {
      
      if ( isSDCFile && this.bldrConfig.sdcProcessAssetGroups.sass?.[filepath] ) {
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

      if ( isSDCFile && this.bldrConfig.sdcProcessAssetGroups.js?.[filepath] ) {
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
    return (this.bldrConfig?.sdcPaths ?? []).some((dir: string) => this.#isChildOfDir(filepath, dir));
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