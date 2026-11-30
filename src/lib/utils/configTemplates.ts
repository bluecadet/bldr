import type { ConfigSettings } from "../@types/configTypes";

/**
 * File contents written by `bldr init`. Kept free of prompts/side effects so tests can
 * generate configs and prove they actually build.
 */
export const configFileContent = (config: ConfigSettings): string =>
  `import { bldrConfig } from '@bluecadet/bldr/config';\n\nexport default bldrConfig(${JSON.stringify(config, null, 2)});\n`;

export const localConfigFileContent = (config: ConfigSettings): string =>
  `import { bldrLocalConfig } from '@bluecadet/bldr/config';\n\nexport default bldrLocalConfig(${JSON.stringify(config, null, 2)});\n`;
