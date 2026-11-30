import type { Syntax } from 'postcss';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'node:module';
import type { CommandSettings } from './@types/commandSettings';
import { logWarn } from './utils/loggers.js';


export class BldrSettings {
  /**
   * @description Singleton instance of BldrSettings
   */
  public static _instance: BldrSettings;

  /**
   * @description Version of the bldr package
   */
  public version!: string;

  /**
   * @description Root directory of the bldr package
   */
  public bldrRoot!: string;

  /**
   * @description Name of the user config file
   */
  public configFileName!: string;

  /**
   * @description Path to the user config file
   */
  public configFilePath!: string;

  /**
   * @description Name of the user local config file
   */
  public localConfigFileName!: string;

  /**
   * @description Path to the user local config file
   */
  public localConfigFilePath!: string;

  /**
   * @description Root directory of the project
   */
  public root!: string;

  /**
   * @description List of allowed process keys
   * @default ['css', 'sass', 'js']
   */
  public allowedProcessKeys!: string[];
  
  /**
   * @description Settings for the command line interface
   */
  public commandSettings!: CommandSettings;
  
  /**
   * @description Flag indicating if the current environment is development
   */
  public isDev!: boolean;
  
  /**
   * @description Syntax rules for postcss
   */
  public syntax!: Syntax;

  constructor() {
    if (BldrSettings._instance) {
      return BldrSettings._instance;
    }

    BldrSettings._instance = this;

    const require         = createRequire(import.meta.url);
    const __dirname       = path.dirname(fileURLToPath(import.meta.url));
    const bldrRoot        = path.join(__dirname, '../..');
    const bldrPackagePath = path.join(bldrRoot, 'package.json');
    const bldrPackageJson = require(bldrPackagePath);

    // Determine User Config File
    // Check for old deprecated file name
    let configFileName = 'bldrConfig.js';
    let configFilePath = path.join(process.cwd(), configFileName);

    if ( fs.existsSync(configFilePath) ) {
      logWarn('bldr', `The config file name "bldrConfig.js" is deprecated. Please rename it to "bldr.config.js".`);
    } else {
      configFileName = 'bldr.config.js';
      configFilePath = path.join(process.cwd(), configFileName);
    }

    // Determine User Local Config File
    this.localConfigFileName = 'bldrConfigLocal.js';
    this.localConfigFilePath = path.join(process.cwd(), this.localConfigFileName);

    if ( fs.existsSync(this.localConfigFilePath) ) {
      logWarn('bldr', `The local config file name "bldrConfigLocal.js" is deprecated. Please rename it to "bldr.local.config.js".`);
    } else {
      this.localConfigFileName = 'bldr.local.config.js';
      this.localConfigFilePath = path.join(process.cwd(), this.localConfigFileName);
    }

    this.version             = bldrPackageJson.version;
    this.bldrRoot            = bldrRoot;
    this.configFileName      = configFileName;
    this.configFilePath      = configFilePath;
    this.root                = process.cwd();
    this.allowedProcessKeys  = ['css', 'sass', 'js'];
    
    // Parse css/pcss as scss so `//` comments and nesting don't break the default parser
    this.syntax = require('postcss-scss');
  }
}