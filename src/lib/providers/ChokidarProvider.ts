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
  /** Content the onChange hook last ran on, keyed by absolute path */
  private hookRanOn = new Map<string, string | null>();
  /** Content of the changed file when its last rebuild started, keyed by absolute path */
  private builtFrom = new Map<string, string | null>();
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
    const processed = this.#readOrNull(file);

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
      // Anything different (a save that landed while it ran, or a formatter's changes) gets
      // its own hook run later; identical rewrites don't.
      this.hookRanOn.set(file, processed);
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
   * @method #buildSdcStyleDependencies
   * @description Rebuild sdc.assetDependencies css/sass (e.g. a storybook bundle of all SDC css)
   */
  async #buildSdcStyleDependencies() {
    const deps = this.bldrConfig?.sdcAssetDependencies;
    if ( !deps?.css && !deps?.sass ) return;

    logGrayText(this.SDCAssetDepBuildMessage);
    for (const dep in deps.css ?? {}) {
      await this.Postcss.buildAssetGroup(deps.css[dep]);
    }
    for (const dep in deps.sass ?? {}) {
      await this.Sass?.buildAssetGroup(deps.sass[dep]);
    }
    logGrayText(this.SDCAssetDepDoneMessage);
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
   * Different files still build in parallel. Afterwards the file is re-checked: chokidar
   * drops change events that land within 50ms of the previous one, so a save made while
   * we worked may have no event of its own.
   */
  #changeFile(filepath: string): Promise<void> {
    const key  = path.resolve(filepath);
    const prev = this.changeQueue.get(key) ?? Promise.resolve();
    const run  = prev
      .then(() => this.#handleChange(filepath))
      .then(() => {
        if ( this.#isStale(key) ) this.#changeFile(filepath);
      })
      .catch((error) => logWarn('bldr', `${error}`));

    this.changeQueue.set(key, run);
    run.then(() => {
      if ( this.changeQueue.get(key) === run ) this.changeQueue.delete(key);
    });

    return run;
  }


  /**
   * @method #isStale
   * @description True when a rebuilt file's content no longer matches what was last built
   * (or, with an onChange hook, what the hook last ran on).
   */
  #isStale(file: string): boolean {
    if ( !this.builtFrom.has(file) ) return false;
    const now = this.#readOrNull(file);
    const hook = this.bldrConfig.userConfig?.onChange;
    return now !== this.builtFrom.get(file) || Boolean(hook && now !== this.hookRanOn.get(file));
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
    const isWrapper = this.#isSDCCssWrapper(filepath);

    // Ignore files that are SDC files but are not in the SDC asset subdirectory
    // (sdc.css.prepend/append files may live there and still need handling)
    if ( isSDCFile && !isWrapper && !path.dirname(filepath).endsWith(this.bldrConfig.sdcAssetSubDirectory) ) {
      return;
    }

    if ( REBUILD_EXTENSIONS.includes(ext) ) {
      const file = path.resolve(filepath);

      if ( this.bldrConfig.userConfig?.onChange ) {
        // Run the hook only on content it hasn't seen (an identical rewrite is its own echo)
        if ( this.#readOrNull(file) !== this.hookRanOn.get(file) ) {
          await this.#runOnChange(filepath);
        }

        // Skip the rebuild only if the output already reflects exactly this content. Without
        // a hook every event rebuilds, so `touch` still forces a rebuild.
        if ( this.builtFrom.has(file) && this.#readOrNull(file) === this.builtFrom.get(file) ) {
          return;
        }
      }

      this.builtFrom.set(file, this.#readOrNull(file));
    }

    // Process css files
    if ( (ext === 'css') || (ext === 'pcss') ) {

      if ( isWrapper ) {
        // Inlined into every SDC css file (even if it is also an entry): rebuild all css
        await this.#buildSdcStyleDependencies();
        await this.Postcss.buildProcessBundle();
      } else if ( isSDCFile && this.bldrConfig.sdcProcessAssetGroups.css?.[filepath] ) {
        await this.#buildSdcStyleDependencies();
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
      
      if ( isSDCFile && this.bldrConfig.sdcProcessAssetGroups.sass?.[filepath] ) {
        await this.#buildSdcStyleDependencies();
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