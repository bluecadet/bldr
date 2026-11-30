if (process.env.NODE_ENV !== 'production') {
  console.log('debug-only-branch');
}
wp.domReady(() => document.body.classList.add('editor-blocks-ready'));
