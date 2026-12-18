import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {parse} from 'yaml';
import {CLI_DIR} from '../paths.mjs';
import {resolveCraftProfile} from '../config/craft-profiles.mjs';

function text(value) {
	return String(value).replace(/\s+/g, ' ').trim().replace(/[\\`*_\[\]<>|~#]/g, '\\$&');
}

function render(manifest, nodeVersion) {
	const {project, craft, redis, plugins = [], hosting, criticalCss} = manifest;
	const profile = resolveCraftProfile(craft);
	const database = profile.database.options.find(option => option.value === project.database);
	const name = project.description?.trim() || project.name.replace(/(^|-)(\w)/g, (_, space, letter) =>
		(space ? ' ' : '') + letter.toUpperCase());
	const rows = [
		['Craft CMS', craft.major + (profile.experimental ? ' (experimental)' : '')],
		['PHP', project.phpVersion],
		['Database', database?.label],
		['Node.js in DDEV', nodeVersion],
		['Redis', redis?.cache && (redis.sessions ? 'Cache and sessions' : 'Cache')],
		['Hosting', {'craft-cloud': 'Craft Cloud', servd: 'Servd'}[hosting]],
	];
	const handles = new Set([...profile.plugins.coreHandles, ...plugins.map(plugin => plugin.handle)]);
	if (hosting === 'servd') handles.add('servd-asset-storage');

	const lines = [
		'# ' + text(name), '',
		'## Local development', '',
		'Start Docker. From the project directory, run `make start` to start DDEV and Vite. Open the site with `make launch` in another terminal.', '',
		'### First time on this machine', '',
		'1. Install Docker, DDEV 1.25+, GNU Make, npm 10+ and Node.js 22.13+ on the 22 line or Node.js 24+.',
		'2. Restore your local `.env` or run `make init-env` and fill in the missing values. Keep credentials out of Git.',
		'3. If you need existing content, restore a local database copy and the matching security key from your team.',
		'4. Run `make install` to install dependencies, apply migrations and build assets.', '',
		'## Project configuration', '',
		'| Component | Setup |', '| --- | --- |',
		...rows.filter(([, value]) => value).map(([label, value]) => '| ' + label + ' | ' + text(value) + ' |'),
		'',
	];
	if (handles.size) lines.push('### Plugins enabled at setup', '', ...[...handles].map(handle => '- ' + text(handle)), '');
	lines.push('## Common commands', '',
		'- `make build` creates production assets.',
		...(criticalCss ? ['- `make build-critical` also generates critical CSS.'] : []),
		'- `make doctor` checks Craft, PHP, the database and dependencies.',
		'- `make doctor-sync` checks DDEV file syncing.',
		'- `make help` lists all commands.', '');
	if (!profile.experimental) lines.push('## Deployment', '',
		'Run `make verify` to check environment settings, then follow the [deployment guide](DEPLOYMENT.md).', '');
	lines.push('[CLI documentation](https://github.com/LindemannRock/craft-cli/blob/main/cli/README.md)', '');
	return lines.join('\n');
}

export function finishProjectReadme(root, manifest) {
	const file = path.join(root, 'README.md');
	if (!fs.lstatSync(file, {throwIfNoEntry: false})?.isFile()) return;
	// Only replace the original quick start. An edited or deleted README belongs to the team.
	const original = fs.readFileSync(path.join(CLI_DIR, 'templates/project/README.md'));
	if (!original.equals(fs.readFileSync(file))) return;
	const config = path.join(root, '.ddev/config.yaml');
	const nodeVersion = fs.existsSync(config) ? parse(fs.readFileSync(config, 'utf8'))?.nodejs_version : undefined;
	const content = render(manifest, nodeVersion);
	const temporary = file + '.' + randomUUID();
	fs.writeFileSync(temporary, content, {flag: 'wx'});
	try {
		fs.renameSync(temporary, file);
	} finally {
		fs.rmSync(temporary, {force: true});
	}
}
