import Module from "node:module";
import { ConfigSettings, ProcessKey } from "../@types/configTypes";
import { colors } from "./loggers.js";
const require  = Module.createRequire(import.meta.url);
const { prompt } = require('enquirer');

export const handlePathPrompt = async (processName: ProcessKey, ext: string, config: ConfigSettings) => {
  
  const basePrompt = await prompt([
    {
      type: 'confirm',
      name: 'use',
      message: `${colors.blue(`Want to process ${ext} files?`)}`,
      initial: true,
    },
  ]);

  if ( basePrompt.use ) {
    const pathPrompt = await prompt([
      {
        type: 'input',
        name: `${processName}Src`,
        message: `${colors.cyan(`${processName} source path`)} ${colors.dim('(from root, can end with glob pattern)')}:`,
        initial: true,
      },
      {
        type: 'input',
        name: `${processName}Dest`,
        message: `${colors.cyan(`${processName} destination path`)} ${colors.dim('(from root, end in dir name)')}:`,
        initial: true,
      },
    ]);

    config[processName] = [
      {
        src: pathPrompt[`${processName}Src`],
        dest: pathPrompt[`${processName}Dest`],
      }
    ];
  }

  return config;
}



export const handleWatchPaths = async (config: ConfigSettings) => {
  
  const basePrompt = await prompt([
    {
      type: 'confirm',
      name: 'use',
      message: `${colors.blue(`Add custom watch paths? (defaults to root directory)`)}`,
    },
  ]);

  if ( basePrompt.use ) {
    const pathPrompt = await prompt([
      {
        type: 'input',
        name: `text`,
        message: `${colors.cyan(`enter a comma seperated list of directory paths`)} ${colors.dim('( from root, can end with glob pattern)')}:`,
      },
    ]);

    config['watchPaths'] = pathPrompt.text.split(',').map((str: string) => str.trim());
  }

  return config;
}



export const handleReloadExtensions = async (config: ConfigSettings) => {
  
  const basePrompt = await prompt([
    {
      type: 'confirm',
      name: 'use',
      message: `${colors.blue(`Add custom reload extensions? (ie html, php, twig etc.)`)}`,
    },
  ]);

  if ( basePrompt.use ) {
    const pathPrompt = await prompt([
      {
        type: 'input',
        name: `text`,
        message: `${colors.cyan(`enter a comma seperated list of extensions`)} ${colors.dim(`(extension name only without a dot, such as 'twig' or 'html')`)}:`,
      },
    ]);

    config['reloadExtensions'] = pathPrompt.text.split(',').map((str: string) => str.trim());
  }

  return config;
}



export const handleSDC = async (config: ConfigSettings) => {
  
  const basePrompt = await prompt([
    {
      type: 'confirm',
      name: 'use',
      message: `${colors.blue(`Configure SDC?`)}`,
      initial: false,
    },
  ]);

  if ( basePrompt.use ) {
    const pathPrompt = await prompt([
      {
        type: 'input',
        name: `directory`,
        message: `${colors.cyan(`path to SDC components from root`)}:`,
      },
      {
        type: 'input',
        name: `assetSubDirectory`,
        message: `${colors.cyan(`subdirectory name within an SDC component that contains raw assets`)} ${colors.dim(`(defaults to 'assets')`)}:`,
        initial: 'assets',
      },
      {
        type: 'confirm',
        name: 'bundle',
        message: `${colors.blue(`Bundle SDC js files?`)}`,
        initial: true,
      },
    ]);

    config['sdc'] = {
      directory: pathPrompt.directory,
      assetSubDirectory: pathPrompt.assetSubDirectory || 'assets',
    }


    config.rolldown = { ...config.rolldown, sdcOptions: { bundle: pathPrompt.bundle } };

    if (pathPrompt.bundle) {
      const sdcPrompt = await prompt([
        {
          type: 'confirm',
          name: 'minify',
          message: `${colors.blue(`Minify SDC js files?`)}`,
          initial: true,
        },
        {
          type: 'select',
          name: 'format',
          message: `${colors.blue(`SDC js output format?`)}`,
          choices: ['es', 'iife', 'cjs', 'umd'],
          initial: 'es',
        },
      ]);

      config.rolldown.sdcOptions = { ...config.rolldown.sdcOptions, minify: sdcPrompt.minify, format: sdcPrompt.format };
    }
  }

  return config;
}










export const handleBrowsersync = async (config: ConfigSettings) => {
  
  const basePrompt = await prompt([
    {
      type: 'confirm',
      name: 'use',
      message: `${colors.blue(`Use browsersync?`)}`,
      initial: true,
    },
  ]);

  if ( !basePrompt.use ) {
    config['browsersync'] = {
      disable: true,
    };
  }

  return config;
}