'use strict';

const fs = require('node:fs');
const js = require('@eslint/js');
const globals = require('globals');
const espree = require('espree');

// Classic scripts share top-level bindings when opened directly from index.html.
const shared = {};
const bindings = {};
for (const file of ['core.js', 'app.js', 'plan-file.js', 'startup.js']) {
  bindings[file] = [];
  const ast = espree.parse(fs.readFileSync(`${__dirname}/${file}`, 'utf8'), { ecmaVersion: 'latest' });
  for (const node of ast.body) {
    if (node.type === 'VariableDeclaration') {
      for (const declaration of node.declarations) {
        if (declaration.id.type === 'Identifier') {
          shared[declaration.id.name] = node.kind === 'const' ? 'readonly' : 'writable';
          bindings[file].push(declaration.id.name);
        }
      }
    } else if (node.id) {
      shared[node.id.name] = 'readonly';
      bindings[file].push(node.id.name);
    }
  }
}

module.exports = [
  { ignores: ['plan.json'] },
  js.configs.recommended,
  ...Object.entries(bindings).map(([file, names]) => ({
    files: [file],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser, ...globals.commonjs,
        ...Object.fromEntries(Object.entries(shared).filter(([name]) => !names.includes(name))),
      },
    },
    rules: { 'no-unused-vars': ['error', { vars: 'local', args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true }] },
  })),
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
];
