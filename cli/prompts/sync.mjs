import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parse} from 'yaml';
import {ROOT} from '../paths.mjs';
import * as p from '@clack/prompts';
import {cancel} from '../utils/cancel.mjs';
import {localSyncSettings} from '../actions/sync.mjs';

export async function promptSyncMode() {
	const settings = localSyncSettings();
	const mode = await p.select({
		message: 'Filesystem synchronisation on this machine',
		initialValue: settings.mode,
		options: [
			{value: 'inherit', label: 'Automatic', hint: 'inherit project and global DDEV settings'},
			{value: 'mutagen', label: 'Mutagen', hint: 'two-way sync'},
			{value: 'none', label: 'Direct mount', hint: 'disable Mutagen locally'},
		],
	});
	if (p.isCancel(mode)) cancel();
	return mode;
}

export async function promptSetupSync(previous = localSyncSettings().mode) {
	const settings = setupSyncOptions();
	if (!settings.options.some(option => option.value === previous)) {
		settings.options.push({value: previous, label: 'Keep current local override (' + previous + ')', summary: previous + ' (local override)'});
	}
	const mode = await p.select({
		message: 'DDEV filesystem sync — ' + settings.source,
		options: settings.options,
		initialValue: previous,
	});
	if (p.isCancel(mode)) cancel();
	return { mode, summary: settings.options.find(option => option.value === mode).summary };
}

export function setupSyncOptions(root = ROOT, globalDir = process.env.DDEV_GLOBAL_CONFIG || path.join(os.homedir(), '.ddev')) {
	const dir = path.join(root, '.ddev');
	const readMode = file => parse(fs.readFileSync(file, 'utf8'))?.performance_mode;
	let source = 'Global DDEV setting';
	let mode;
	try {
		const configs = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(name => /^config(?:\..+)?\.ya?ml$/.test(name)).sort();
		// DDEV loads the base file first, followed by alphabetically ordered overrides.
		const base = configs.filter(name => /^config\.ya?ml$/.test(name));
		for (const name of [...base, ...configs.filter(name => !base.includes(name))]) {
			if (/^config\.local\.ya?ml$/.test(name)) continue;
			const value = readMode(path.join(dir, name));
			if (value) {
				mode = value;
				source = 'Project setting';
			}
		}
		if (!mode || mode === 'global') {
			source = 'Global DDEV setting';
			mode = readMode(path.join(globalDir, 'global_config.yaml'));
		}
	} catch {
		mode = undefined;
	}
	const status = mode === 'mutagen' ? 'Mutagen enabled' : mode === 'none' ? 'Mutagen disabled' : 'unknown';
	const inherited = source.startsWith('Global') ? 'global DDEV setting' : 'project setting';
	const options = [{
		value: 'inherit',
		label: 'Inherit ' + inherited,
		summary: status + ' (inherited from ' + inherited + ')',
	}];
	if (mode !== 'mutagen') options.push({value: 'mutagen', label: 'Enable Mutagen for this project on this machine', summary: 'Mutagen enabled (local override)'});
	if (mode !== 'none') options.push({value: 'none', label: 'Disable Mutagen for this project on this machine', summary: 'Mutagen disabled (local override)'});
	return {source: source + ' — ' + status, options};
}
