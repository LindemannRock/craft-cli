import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const scopes = readFileSync(new URL('../.githooks/commit-scopes', import.meta.url), 'utf8').trim().split(/\s+/);
const fail = message => { console.error('commit-msg: ' + message); process.exit(1); };
const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(line => line.trim() && !line.startsWith('#'));
const subject = lines[0] ?? '';
if (/^(Merge |Revert "|fixup! |squash! |amend! )/.test(subject)) process.exit(0);
if (lines.some(line => /^Split into separate commits:/i.test(line))) fail('Remove the suggestion wrapper and commit each part separately.');
if (/audit[- ](finding|batch|regression)/i.test(subject)) fail('Describe the behavior instead of internal audit notes.');
const match = /^(feat|fix|security|perf|revert|docs|style|chore|refactor|test|build|ci)(?:\(([a-z0-9-]+)\))?(!)?: (\S.*)$/.exec(subject);
if (!match || subject.length > 100 || subject.endsWith('.')) fail('Use type(scope): concrete action, up to 100 characters without a trailing period.');
const [, type, scope, breaking, description] = match;
const releaseTitle = /^chore\(main\): release \d+\.\d+\.\d+$/.test(subject);
if (scope && !scopes.includes(scope) && !releaseTitle) fail('Choose a scope from .githooks/commit-scopes or omit it.');
if (!/^[a-z]/.test(description) || /(?:^| and )(?:update|improve|change|tweak|adjust|enhance|modify|refine|refresh|polish|rework|misc|clean up|work on)\b/.test(description)) fail('Start with a specific lowercase verb.');
if (breaking || lines.some(line => /^BREAKING[ -]CHANGE:/.test(line))) {
  const {version} = JSON.parse(execFileSync('git', ['show', ':cli/package.json'], {encoding:'utf8'}));
  if (!/^[1-9]\d*\./.test(version)) fail('Breaking markers are disabled for 0.x.');
}
const paths = execFileSync('git', ['diff', '--cached', '--name-only', '--no-renames', '-z'], {encoding:'utf8'}).split('\0').filter(Boolean);
const testsOnly = paths.length && paths.every(path => /(^|\/)tests?\/|\.test\.mjs$/.test(path));
if (testsOnly && type !== 'test') fail('Use test for tests alone.');
if (!testsOnly && paths.length && paths.every(path => /^(\.githooks|\.github|\.vscode|scripts)\//.test(path)) && type !== 'chore') fail('Use chore for contributor tooling.');
