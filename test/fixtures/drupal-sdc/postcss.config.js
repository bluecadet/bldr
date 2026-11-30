// Tiny inline plugin: proves bldr loads this config and passes ctx.bldrEnv.
const marker = (env) => ({
  postcssPlugin: 'bldr-marker',
  Once(root) { root.append({ text: `bldr-env:${env}` }); },
});

export default (ctx) => ({ plugins: [marker(ctx.bldrEnv)] });
