import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
	buildSetupManifest,
	markSetupComplete,
	readSetupManifest,
	writeSetupManifest,
} from '../actions/setupManifest.mjs';

const tempDirs = [];
const tempProject = () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'craft-manifest-test-'));
	tempDirs.push(root);
	return root;
};

afterEach(() => {
	for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('setup manifest', () => {
	const state = {
		project: {
			name: 'demo',
			description: 'Demo',
			timezone: 'UTC',
			language: 'en-US',
			phpVersion: '8.4',
			weekStartDay: 1,
			cpTrigger: 'cms',
			adminEmail: 'admin@example.com',
			adminPassword: 'never-store-me',
			systemEmail: 'info@example.com',
			noReplyEmail: '',
		},
		database: { value: 'mysql' },
		sites: [{ handle: 'english', language: 'en-US', urlPrefix: '', name: 'Demo', label: 'English' }],
		selectedLr: [{ value: 'vendor/search', handle: 'search-manager', version: '^5', edition: 'pro' }],
		selectedTp: [],
		selectedHosting: { value: 'craft-cloud' },
		useRedisCache: true,
		useRedisSession: true,
		translationCategory: 'messages',
		geoFallback: { country: 'AE', city: 'Dubai' },
		smtpCredentials: {
			host: 'smtp.example.com',
			username: 'secret-user',
			password: 'secret-pass',
			useAuth: true,
			encryption: 'tls',
		},
	};

	it('keeps reproducible choices and excludes credentials', () => {
		const manifest = buildSetupManifest(state);
		const serialized = JSON.stringify(manifest);
		expect(manifest.status).toBe('pending');
		expect(manifest.craft).toEqual({ profile: 'craft5', major: 5, channel: 'stable' });
		expect(manifest.plugins[0]).toMatchObject({ handle: 'search-manager', edition: 'pro' });
		expect(manifest.sites[0].language).toBe('en-US');
		expect(manifest.geoFallback).toEqual({ country: 'AE', city: 'Dubai' });
		expect(serialized).not.toContain('never-store-me');
		expect(serialized).not.toContain('secret-user');
		expect(serialized).not.toContain('secret-pass');
	});

	it('normalizes manifests created before Craft profiles were introduced', () => {
		const root = tempProject();
		fs.writeFileSync(
			path.join(root, '.craft-starter.json'),
			JSON.stringify({ schemaVersion: 1, status: 'complete', project: { name: 'legacy' } }),
		);
		expect(readSetupManifest({ root }).craft).toEqual({ profile: 'craft5', major: 5, channel: 'stable' });
	});

	it('fails loudly instead of partially loading an unavailable profile', () => {
		const root = tempProject();
		fs.writeFileSync(
			path.join(root, '.craft-starter.json'),
			JSON.stringify({
				schemaVersion: 1,
				status: 'complete',
				craft: { profile: 'craft7', major: 7, channel: 'alpha' },
			}),
		);
		expect(() => readSetupManifest({ root })).toThrow(/Unsupported Craft profile/);
	});

	it('persists pending state and marks it complete atomically', () => {
		const root = tempProject();
		writeSetupManifest(state, { root });
		expect(readSetupManifest({ root }).status).toBe('pending');
		expect(() => markSetupComplete({root})).toThrow('configuration');
		writeSetupManifest({...readSetupManifest({root}), stage: 'configured'}, {root});
		markSetupComplete({ root });
		expect(readSetupManifest({ root }).status).toBe('complete');
		expect(fs.existsSync(path.join(root, '.craft-starter.json.tmp'))).toBe(false);
	});

	const copyQuickStart = root => {
		const file = path.join(root, 'README.md');
		fs.copyFileSync(new URL('../templates/project/README.md', import.meta.url), file);
		return file;
	};

	it('writes a project guide only after setup and keeps credentials private', () => {
		const root = tempProject();
		const file = copyQuickStart(root);
		const manifest = buildSetupManifest({...state, useCritical: true, selectedHosting: {value: 'servd'}});
		writeSetupManifest(manifest, {root});
		expect(() => markSetupComplete({root})).toThrow('configuration');
		expect(fs.readFileSync(file, 'utf8')).toContain('make create');
		writeSetupManifest({...manifest, stage: 'configured'}, {root});
		markSetupComplete({root});
		const guide = fs.readFileSync(file, 'utf8');
		expect(guide).toMatch(/^# Demo/);
		for (const token of ['PHP | 8.4', 'MySQL 8.0', 'Cache and sessions', 'ckeditor', 'search-manager', 'servd-asset-storage',
			'make install', 'make build-critical', 'DEPLOYMENT.md']) expect(guide).toContain(token);
		expect(guide).not.toMatch(/admin@example|never-store-me|secret-user|secret-pass|make create/);
	});

	it('omits unselected features and Craft 5 deployment advice for Craft 6', () => {
		const root = tempProject();
		const file = copyQuickStart(root);
		const manifest = buildSetupManifest({craftProfile: 'craft6', project: {name: 'sample-site'}, database: {value: 'postgres-17'}});
		writeSetupManifest({...manifest, stage: 'configured'}, {root});
		markSetupComplete({root});
		const guide = fs.readFileSync(file, 'utf8');
		expect(guide).toContain('6 (experimental)');
		expect(guide).toContain('PostgreSQL 17');
		expect(guide).not.toMatch(/Redis|Hosting|Plugins enabled|build-critical|DEPLOYMENT.md/);
	});

	it.each(['edited', 'deleted', 'linked'])('preserves a README that was %s before completion', variant => {
		const root = tempProject();
		const file = copyQuickStart(root);
		const target = path.join(root, 'custom.md');
		if (variant === 'edited') fs.writeFileSync(file, 'Custom documentation');
		else if (variant === 'deleted') fs.unlinkSync(file);
		else {
			fs.renameSync(file, target);
			fs.symlinkSync(target, file);
		}
		writeSetupManifest({...buildSetupManifest(state), stage: 'configured'}, {root});
		markSetupComplete({root});
		if (variant === 'edited') expect(fs.readFileSync(file, 'utf8')).toBe('Custom documentation');
		if (variant === 'deleted') expect(fs.existsSync(file)).toBe(false);
		if (variant === 'linked') {
			expect(fs.lstatSync(file).isSymbolicLink()).toBe(true);
			expect(fs.readFileSync(target, 'utf8')).toContain('make create');
		}
	});
});
