// Stand-in for a linter run by `onChange`: records the path bldr passes in.
import fs from 'node:fs';

fs.appendFileSync('onchange.log', `${process.argv[2]}\n`);
