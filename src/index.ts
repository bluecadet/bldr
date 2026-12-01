#! /usr/bin/env node

import { createRequire } from 'node:module';
import { Command } from 'commander';
import { CommandSettings } from './lib/@types/commandSettings.js';
import { Bldr } from './lib/Bldr.js';

const handleInit = async (commandOptions: CommandSettings) => {
  let run = await import('./commands/init.js');
  run.default(commandOptions);
}

const { version } = createRequire(import.meta.url)('../package.json');

const bldrCLI = new Command();

bldrCLI
  .description('Configurable build tool for css, sass and js')
  .version(version, '-v, --version')
  .option('-e, --env <name>', 'env key name from config')

bldrCLI
  .command('dev')
  .description('create a local dev environment with live reloading')
  .alias('watch')
  .option(
    '-s, --start',
    'run all `dev` processes before starting local enviornment'
  )
  .option(
    '-o, --once',
    'run all `dev` processes once without starting local enviornment'
  )
  .action((_options, cmd) => {
    new Bldr(cmd.optsWithGlobals(), true);
  });

bldrCLI
  .command('build')
  .description('create a production build')
  .action((_options, cmd) => {
    new Bldr(cmd.optsWithGlobals(), false);
  });

bldrCLI
  .command('lint')
  .description('removed in bldr v3: run your linter directly')
  .action(() => {
    // Kept so `"lint": "bldr lint"` scripts fail with directions instead of "unknown command"
    console.error('`bldr lint` was removed in bldr v3. Run your linter directly, e.g. `npx @biomejs/biome check .`');
    process.exit(1);
  });

bldrCLI
  .command('init')
  .description('create basic bldr config files')
  .action((commandOptions) => {
    handleInit(commandOptions);
  });

bldrCLI.parse(process.argv);

const options = bldrCLI.opts();