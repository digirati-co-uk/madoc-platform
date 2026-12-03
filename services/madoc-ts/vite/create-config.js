import react from '@vitejs/plugin-react';
import { readFileSync } from 'fs';
import path from 'path';
import { styledComponents } from './styled-components.js';

const pkg = JSON.parse(readFileSync('./package.json').toString());

export const ENV = [
  'NODE_ENV',
  'NODE_DEBUG',
  'MIGRATE',
  'API_GATEWAY',
  'GATEWAY_HOST',
  'NODE_APP_INSTANCE',
  'MADOC_INSTALLATION_CODE',
  'COOKIE_KEYS',
  'MADOC_TWO_FACTOR_KEY',
  'SERVER_PORT',
  'REDIS_HOST',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'GITHUB_CLIENT_CALLBACK_URL',
  'MADOC_ROOT_PATH',
  'STORAGE_FILE_DIRECTORY',
  'OMEKA_FILE_DIRECTORY',
  'THEME_DIR',
  'JWT_REQUEST_DIR',
  'JWT_RESPONSE_DIR',
  'MADOC_KEY_PATH',
  'DATABASE_HOST',
  'DATABASE_PORT',
  'DATABASE_USER',
  'DATABASE_PASSWORD',
  'DATABASE_NAME',
  'DATABASE_SCHEMA',
  'DATABASE_SCHEMA',
  'POSTGRES_POOL_SIZE',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_SECURITY',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'MAIL_FROM_USER',
  'CAPTURE_MODEL_API_MIGRATED',
];

// These are CJS modules
const TO_BUNDLE = [
  'jose',
  'sourcemapped-stacktrace',
  'react-dropzone',
  'styled-components',
  'immer',
  'node-fetch',
  'react-accessible-dropdown-menu-hook',
  'rich-markdown-editor',
  'react-iiif-vault',
  'react-dnd',
];

const DEDUPE = ['react', 'react-dom', 'styled-components', 'react-dnd', 'react-dnd-multi-backend'];

export function createConfig(name, entry) {
  return ({ command, mode }) => ({
    define: addEnvironmentVariables(ENV),
    clearScreen: false,
    resolve: {
      dedupe: DEDUPE,
      alias: [
        { find: /^@\//, replacement: `${path.resolve(process.cwd(), 'src')}/` },
        {
          find: /^react-accessible-dropdown-menu-hook$/,
          replacement: path.resolve(process.cwd(), 'vite/react-accessible-dropdown-menu-hook.js'),
        },
      ],
    },
    build: {
      dedupe: DEDUPE,
      outDir: `dist/${name}`,
      lib: {
        formats: ['es'],
        fileName: format => `bundle.${format}.js`,
        entry,
      },
      manifest: true,
      target: ['node24'],
      minify: false,
      sourcemap: true,
      rollupOptions: {
        output: {
          banner:
            "import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);",
        },
        external: [
          // Node + missing deps.
          'pm2',
          'child_process',
          'fs',
          'path',
          'vm2',
          'crypto',
          'http',
          'https',
          'dns/promises',
          'net',
          'module',
          'url',
          'stream',
          'stream/promises',
          'timers/promises',
          'readline',
          'whatwg-url',
          'zlib',
          'util',
          'assert',
          'async_hooks',
          'node:assert',
          'node:async_hooks',
          'node:os',
          'debug',
          'csv-stringify',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          ...Object.keys(pkg.dependencies),
          ...Object.keys(pkg.devDependencies),
        ].filter(t => TO_BUNDLE.indexOf(t) === -1),
      },
      emptyOutDir: false,
      watch:
        mode === 'production'
          ? undefined
          : {
              awaitWriteFinish: {
                stabilityThreshold: 10000,
                pollInterval: 500,
              },
            },
    },
    plugins: [
      react({
        jsxRuntime: 'automatic',
      }),
      ...(name === 'server' ? [styledComponents()] : []),
    ],
  });
}

function addEnvironmentVariables(variables) {
  const defined = {
    __SERVER__: JSON.stringify('true'),
  };
  for (const variable of variables) {
    defined[`process.env.${variable}`] = `process.env.${variable}`;
  }
  return defined;
}
