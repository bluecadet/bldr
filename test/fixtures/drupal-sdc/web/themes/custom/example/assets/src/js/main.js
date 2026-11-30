import { ready } from './lib/ready.js';

((Drupal) => {
  Drupal.behaviors.exampleTheme = { attach: () => ready('theme-main') };
})(window.Drupal);
