#!/usr/bin/env node
import fs from 'node:fs';
import {parse} from 'yaml';
import {parseEnv} from 'node:util';
import {readSetupManifest} from '../actions/setupManifest.mjs';
import {resolveCraftProfile} from '../config/craft-profiles.mjs';

const manifest = readSetupManifest();
const profile = resolveCraftProfile(manifest?.craft);
const source = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
// Node 22.13 needs a final newline to parse a trailing inline comment.
const values = parseEnv(source + '\n');
for (const line of source.split(/\r?\n/)) {
	const entry = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z_0-9]*)\s*=\s*(.*)$/);
	if (!entry) continue;
	const [, key, raw] = entry;
	// Preserve generated TODO markers, but ignore trailing dotenv comments.
	if (!values[key] && /^#\s*TODO:/i.test(raw)) values[key] = raw;
}
const required = profile.major === 6 ?
	['APP_KEY', 'APP_URL', 'DB_CONNECTION', 'DB_HOST', 'DB_DATABASE'] :
	['CRAFT_SECURITY_KEY', 'PRIMARY_SITE_URL', 'CRAFT_DB_DRIVER', 'CRAFT_DB_SERVER', 'CRAFT_DB_DATABASE'];
if (manifest?.hosting === 'servd') required.push('SERVD_PROJECT_SLUG', 'SERVD_SECURITY_KEY', 'SERVD_BASE_URL');
if (manifest?.email?.type === 'postmark' || manifest?.email?.deferredPostmark) required.push('POSTMARK_TOKEN');
if (manifest?.email?.type === 'smtp') {
	required.push(...(profile.major === 6 ? ['MAIL_HOST', 'MAIL_PORT'] : ['SMTP_HOSTNAME', 'SMTP_PORT']));
	if (manifest.email.useAuthentication) required.push(...(profile.major === 6 ? ['MAIL_USERNAME', 'MAIL_PASSWORD'] : ['SMTP_USERNAME', 'SMTP_PASSWORD']));
}
const missing = new Set();
for (const key of new Set([...required, ...Object.keys(values)])) {
	const value = (process.env[key] ?? values[key] ?? '').trim();
	if (/^#\s*TODO:/i.test(value) || (required.includes(key) && (!value || value.startsWith('#')))) missing.add(key);
}
if ((process.env.POSTMARK_TOKEN ?? values.POSTMARK_TOKEN)?.trim() === 'POSTMARK_API_TEST') {
	console.error('Replace the Postmark test token before deployment.');
	process.exitCode = 1;
}
if (manifest?.email?.deferredPostmark) {
	const file = profile.paths.projectConfig + '/project.yaml';
	let email;
	try {
		email = fs.existsSync(file) ? parse(fs.readFileSync(file, 'utf8'))?.email : null;
	} catch {
		// YAML parser errors can include lines containing credentials.
		console.error('Unable to read email settings from ' + file + '. Check the project YAML.');
		process.exitCode = 1;
	}
	if (email?.transportType !== 'craftcms\\postmark\\Adapter') {
		console.error('Select Postmark in Craft email settings and commit Project Config before deploying.');
		process.exitCode = 1;
	} else if (email.transportSettings?.token !== '$POSTMARK_TOKEN') {
		console.error('Reference $POSTMARK_TOKEN in Craft email settings before committing Project Config.');
		process.exitCode = 1;
	}
}
if (missing.size) {
	console.error('Missing values or unresolved placeholders: ' + [...missing].join(', '));
	process.exitCode = 1;
} else if (!process.exitCode) console.log('Checked required environment values and TODO placeholders. Credentials and deployment connectivity were not tested.');
