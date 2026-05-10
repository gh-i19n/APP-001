#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const COLOR_RESET = '\x1b[0m';
const COLOR_BOLD = '\x1b[1m';
const COLOR_CYAN = '\x1b[36m';
const COLOR_GREEN = '\x1b[32m';
const COLOR_YELLOW = '\x1b[33m';

function log(msg: string) {
  console.log(`${COLOR_CYAN}${msg}${COLOR_RESET}`);
}

function success(msg: string) {
  console.log(`${COLOR_GREEN}${msg}${COLOR_RESET}`);
}

function warn(msg: string) {
  console.log(`${COLOR_YELLOW}${msg}${COLOR_RESET}`);
}

function prompt(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`${COLOR_BOLD}${question}${COLOR_RESET}`, (answer: string) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

interface RenameOptions {
  appName: string;
  workspaceScope: string;
  displayName: string;
  port: number;
}

function replaceInFile(filePath: string, replacements: [string | RegExp, string][]) {
  let content = readFileSync(filePath, 'utf-8');
  for (const [from, to] of replacements) {
    content = content.replaceAll(from, to);
  }
  writeFileSync(filePath, content);
}

function walkDir(dir: string, fn: (path: string) => void) {
  const entries = readdirSync(dir);
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    if (entry === 'node_modules' || entry === '.git' || entry === '.turbo' || entry === '.next' || entry === 'dist') continue;
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walkDir(fullPath, fn);
    } else {
      fn(fullPath);
    }
  }
}

function renameDir(oldPath: string, newPath: string) {
  const { renameSync } = require('node:fs') as typeof import('node:fs');
  renameSync(oldPath, newPath);
}

async function main() {
  console.log('\n' + COLOR_BOLD + '  eventorch — Project Rename Script' + COLOR_RESET + '\n');
  console.log('  This script will rename the starter app and workspace namespace.\n');

  const useDryRun = process.argv.includes('--dry-run');

  const appName = await prompt('  App name (kebab-case, e.g. my-saas): ');
  const workspaceScope = await prompt('  Workspace scope (e.g. @my-org): ');
  const displayName = await prompt('  Display name (e.g. "My SaaS"): ');
  const portInput = await prompt('  Dev server port (default: 3000): ');
  const port = parseInt(portInput, 10) || 3000;

  const oldAppName = 'eventorch';
  const oldScope = '@eventorch';
  const oldDisplayName = 'eventorch';
  const oldPort = 3000;

  log(`\n  Configuration:`);
  log(`    App: ${oldAppName} → ${appName}`);
  log(`    Scope: ${oldScope} → ${workspaceScope}`);
  log(`    Display: ${oldDisplayName} → ${displayName}`);
  log(`    Port: ${oldPort} → ${port}`);

  if (useDryRun) {
    warn('\n  DRY RUN — no files will be modified.\n');
  }

  const confirm = await prompt('\n  Proceed? (y/N): ');
  if (confirm.toLowerCase() !== 'y') {
    warn('\n  Aborted.\n');
    process.exit(0);
  }

  log('\n  Renaming files...\n');

  const files: string[] = [];
  walkDir(ROOT, (filePath) => {
    const ext = filePath.split('.').pop() || '';
    const textExts = ['ts', 'tsx', 'js', 'mjs', 'json', 'yml', 'yaml', 'css', 'md', 'example', 'gitignore', 'nvmrc'];
    if (textExts.includes(ext) || filePath.endsWith('gitignore') || filePath.endsWith('nvmrc')) {
      files.push(filePath);
    }
  });

  const replacements: [string | RegExp, string][] = [
    [oldAppName, appName],
    [oldScope, workspaceScope],
    [oldDisplayName, displayName],
    [`:${oldPort}`, `:${port}`],
  ];

  for (const filePath of files) {
    replaceInFile(filePath, replacements);
  }

  if (!useDryRun) {
    const oldAppDir = join(ROOT, 'apps', oldAppName);
    const newAppDir = join(ROOT, 'apps', `${appName}-app`);

    if (existsSync(oldAppDir)) {
      const { renameSync } = await import('node:fs');
      renameSync(oldAppDir, newAppDir);
      success(`  Renamed apps/${oldAppName}/ → apps/${appName}-app/`);
    }

    const rootPkgPath = join(ROOT, 'package.json');
    const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf-8'));
    rootPkg.name = appName;
    writeFileSync(rootPkgPath, JSON.stringify(rootPkg, null, 2) + '\n');

    success(`  Updated root package.json name to "${appName}"`);
    success(`\n  Done! Run 'pnpm install' to regenerate the lockfile.\n`);
  }
}

main().catch(console.error);
