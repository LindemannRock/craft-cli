import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {generateEnvFile} from '../actions/env.mjs';
import {suggestedProjectName} from '../prompts/project.mjs';
import {setupSyncOptions} from '../prompts/sync.mjs';
import {buildSetupManifest, writeSetupManifest} from '../actions/setupManifest.mjs';

let root;
beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), 'wizard-'));
	fs.mkdirSync(path.join(root, '.ddev'));
});
afterEach(() => fs.rmSync(root, {recursive: true, force: true}));

it('derives a bounded project slug from the working directory', () => {
	expect(suggestedProjectName('/projects/Starter Test_02')).toBe('starter-test-02');
	expect(suggestedProjectName('a'.repeat(70))).toHaveLength(63);
});

it('shows the opposite override for a known setting and allows both when unknown', () => {
	const choices = () => setupSyncOptions(root, root).options.map(o => o.value);
	expect(choices()).toEqual(['inherit', 'mutagen', 'none']);
	fs.writeFileSync(path.join(root, 'global_config.yaml'), 'performance_mode: mutagen');
	fs.rmdirSync(path.join(root, '.ddev'));
	expect(choices()).toEqual(['inherit', 'none']);
	fs.mkdirSync(path.join(root, '.ddev'));
	fs.writeFileSync(path.join(root, '.ddev/config.yaml'), 'performance_mode: none');
	expect(choices()).toEqual(['inherit', 'mutagen']);
	expect(setupSyncOptions(root, root).source).toContain('Project setting');
	fs.writeFileSync(path.join(root, '.ddev/config.custom.yaml'), 'performance_mode: mutagen');
	expect(choices()).toEqual(['inherit', 'none']);
});

it('defers Postmark without requiring a token for local installation and checks it for deploy', () => {
	const manifest = buildSetupManifest({selectedTp: [{handle: 'postmark', value: 'craftcms/postmark'}]});
	expect(manifest.email).toEqual({type: 'default', deferredPostmark: true});
	writeSetupManifest(manifest, {root});
	generateEnvFile({
		root, emailPlan: manifest.email, project: {
			name: 'demo', systemEmail: 'hello@example.com', adminEmail: 'admin@example.com',
			timezone: 'Asia/Dubai', language: 'en', cpTrigger: 'cms',
		},
	});
	const env = fs.readFileSync(path.join(root, '.env'), 'utf8');
	expect(env).toMatch(/^POSTMARK_TOKEN=$/m);
	expect(env).toContain('MAILPIT_SMTP_HOSTNAME=127.0.0.1');
	const config = path.join(root, 'config/project/project.yaml');
	fs.mkdirSync(path.dirname(config), {recursive: true});
	fs.writeFileSync(config, 'email:\n  transportType: yii\\smtp\n');

	const verify = token => spawnSync(process.execPath, [path.join(import.meta.dirname, '../scripts/verify.mjs')], {
		cwd: root, encoding: 'utf8',
		env: {CRAFT_SECURITY_KEY: 'test', PRIMARY_SITE_URL: 'https://test.example', CRAFT_DB_DRIVER: 'mysql',
			CRAFT_DB_SERVER: 'db', CRAFT_DB_DATABASE: 'db', POSTMARK_TOKEN: token},
	});
	expect(verify('').stderr).toContain('POSTMARK_TOKEN');
	expect(verify('example-value').stderr).toContain('Select Postmark');
	fs.writeFileSync(config, 'email:\n  transportType: craftcms\\postmark\\Adapter\n');
	fs.appendFileSync(config, '  transportSettings:\n    token: example-literal\n');
	const literal = verify('example-value');
	expect(literal.status).toBe(1);
	expect(literal.stderr).toContain('$POSTMARK_TOKEN');
	expect(literal.stderr).not.toContain('example-literal');
	fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace('example-literal', '$POSTMARK_TOKEN'));
	expect(verify('POSTMARK_API_TEST').status).toBe(1);
	expect(verify('example-value').status).toBe(0);
	for (const value of ['POSTMARK_API_TEST # dev', '"POSTMARK_API_TEST" # dev']) {
		fs.writeFileSync(path.join(root, '.env'), env + '\nPOSTMARK_TOKEN=' + value + '\n');
		expect(verify(undefined).stderr).toContain('Replace the Postmark test token');
	}
	fs.writeFileSync(path.join(root, '.env'), env + '\nCUSTOM_SETTING=# TODO: customize\n');
	expect(verify('example-value').stderr).toContain('CUSTOM_SETTING');
});
