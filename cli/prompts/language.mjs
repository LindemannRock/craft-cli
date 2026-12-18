import * as p from '@clack/prompts';
import { COMMON_LANGUAGES, ALL_LANGUAGES } from '../config/languages.mjs';
import { cancel } from '../utils/cancel.mjs';

export async function promptLanguage(message, initialValue, sites = []) {
	const languages = new Map([...COMMON_LANGUAGES, ...ALL_LANGUAGES].map(l => [l.value, l.name]));
	const language = await p.autocomplete({
		message,
		initialValue: initialValue ?? COMMON_LANGUAGES.find(l => !sites.some(site => site.language === l.value))?.value ?? 'en',
		maxItems: 7,
		options: Array.from(languages, ([value, label]) => ({
			value, label,
			hint: sites.some(site => site.language === value) ? 'already in use' : undefined,
		})),
		filter: (input, option) => (option.label + ' ' + option.value).toLowerCase().includes(input.toLowerCase()),
	});
	if (p.isCancel(language)) cancel();
	return language;
}
