/**
 * Project-level prompts: project name, site name, timezone, language,
 * admin credentials, system email.
 *
 * @copyright 2026 LindemannRock
 * @license MIT
 */

import * as p from '@clack/prompts';
import { promptLanguage } from './language.mjs';
import { resolveCraftProfile } from '../config/craft-profiles.mjs';
import { promptDatabase } from './database.mjs';
import { cancel } from '../utils/cancel.mjs';
import { isValidEmail } from '../utils/validate.mjs';
import path from 'node:path';

export function suggestedProjectName(directory) {
	return path.basename(directory).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 63).replace(/^-|-$/g, '');
}

/**
 * Format a timezone's UTC offset as a human-readable string, e.g. "UTC+4" or "UTC-5:30".
 * Uses Intl.DateTimeFormat to get the real offset for a given date (handles DST).
 */
function getUtcOffset(tz, date) {
	try {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone: tz,
			timeZoneName: 'shortOffset',
		}).formatToParts(date);
		const offsetPart = parts.find((p) => p.type === 'timeZoneName');
		// "GMT+4" → "UTC+4", "GMT" → "UTC+0"
		const raw = offsetPart?.value || 'GMT';
		return raw === 'GMT' ? 'UTC+0' : raw.replace('GMT', 'UTC');
	} catch {
		return 'UTC';
	}
}

export async function promptProject({ craftProfile, previous = {} } = {}) {
	const profile = resolveCraftProfile(craftProfile);
	// Part 1 — basic project details
	const base = await p.group(
		{
			name: () =>
				p.text({
					message: 'Project name (DDEV + package name)',
					placeholder: 'my-project',
					initialValue: previous.name ?? suggestedProjectName(process.cwd()),
					validate: (v) => {
						if (!v) return 'Project name is required';
						if (v.length > 63) return 'Max 63 characters (DNS limit)';
						if (!/^[a-z0-9-]+$/.test(v)) return 'Use lowercase letters, numbers, and hyphens only';
					},
				}),
			description: ({ results }) =>
				p.text({
					message: 'Site name',
					initialValue: previous.description ?? results.name.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
				}),
		},
		{ onCancel: () => cancel() },
	);

	// Timezone — autocomplete from all IANA timezones with UTC offset display.
	// Supports searching by zone name ("dubai"), region ("asia"), offset ("+4", "UTC+4"),
	// or city-style partial matches ("new_y" → America/New_York).
	const systemZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const zones = new Set([systemZone, 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York',
		'America/Los_Angeles', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Tokyo', ...Intl.supportedValuesOf('timeZone')]);
	const now = new Date();
	const timezone = await p.autocomplete({
		message: 'Timezone (search by name, region or offset like +4)',
		initialValue: previous.timezone ?? systemZone,
		maxItems: 7,
		options: Array.from(zones, value => ({ value, label: value + ' (' + getUtcOffset(value, now) + ')' })),
		filter: (input, option) => option.label.toLowerCase().includes(input.toLowerCase()),
	});
	if (p.isCancel(timezone)) cancel();
	const language = await promptLanguage('Default site and control panel language', previous.language);

	const phpVersion = await p.select({
		message: 'PHP version',
		options: profile.php.options,
		initialValue: previous.phpVersion ?? profile.php.default,
	});
	if (p.isCancel(phpVersion)) cancel();

	const database = await promptDatabase({ craftProfile: profile, previous: previous.database });

	// Part 2 — credentials
	const credentials = await p.group(
		{
			weekStartDay: () =>
				p.select({
					message: 'First day of the week',
					options: [
						{ value: 1, label: 'Monday' },
						{ value: 0, label: 'Sunday' },
					],
					initialValue: previous.weekStartDay ?? 1,
				}),
			cpTrigger: () =>
				p.text({
					message: 'Control panel URL segment',
					placeholder: 'cms',
					initialValue: previous.cpTrigger ?? 'cms',
					validate: (v) => {
						if (!v) return 'CP trigger is required';
						if (!/^[a-z0-9-]+$/.test(v)) return 'Use lowercase letters, numbers, and hyphens only';
					},
				}),
			adminEmail: () =>
				p.text({
					message: 'Admin email (CP login)',
					placeholder: 'admin@example.com',
					initialValue: previous.adminEmail,
					validate: (v) => {
						if (!isValidEmail(v)) return 'Enter a valid email address';
					},
				}),
			adminPassword: () =>
				p.password({
					message: 'Admin password (minimum 10 chars — use a passphrase)',
					validate: (v) => {
						if (!v || v.length < 10) return 'Password must be at least 10 characters';
					},
				}),
			confirmPassword: ({ results }) =>
				p.password({
					message: 'Confirm admin password',
					validate: v => v === results.adminPassword ? undefined : 'Passwords do not match',
				}),
			systemEmail: () =>
				p.text({
					message: 'System email (from address for outgoing mail)',
					placeholder: 'info@example.com',
					initialValue: previous.systemEmail,
					defaultValue: 'info@example.com',
					validate: (v) => {
						const val = v || 'info@example.com';
						if (!isValidEmail(val)) return 'Enter a valid email address';
					},
				}),
			noReplyEmail: () =>
				p.text({
					message: 'Reply-to email (leave blank to use system email)',
					placeholder: 'support@example.com',
					initialValue: previous.noReplyEmail,
					validate: (v) => {
						if (!v) return; // empty = use system email as reply-to (handled downstream)
						if (!isValidEmail(v)) return 'Enter a valid email address or leave empty';
					},
				}),
		},
		{ onCancel: () => cancel() },
	);

	delete credentials.confirmPassword;
	return { ...base, timezone, language, phpVersion, database, ...credentials };
}
