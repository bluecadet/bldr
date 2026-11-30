import { greet } from './lib/greet.js';
import legacy from './lib/legacy.cjs';

/* this comment should not survive a production build */
document.body.dataset.greeting = greet('bldr') + legacy.value;

// target check: es2022 keeps optional chaining, lower targets rewrite it
window.optionalChain = window.config?.flag ?? 'fallback-value';
