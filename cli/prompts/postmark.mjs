/**
 * Postmark-specific credentials prompt.
 * Only shown when Postmark is selected as a plugin.
 *
 * @copyright 2026 LindemannRock
 * @license MIT
 */

import * as p from '@clack/prompts';
import { cancel } from '../utils/cancel.mjs';

export async function promptPostmarkToken() {
	const ready = await p.confirm({
		message: 'Enter a Postmark server token now? Choose No to use Mailpit locally and configure Postmark later.',
		initialValue: false,
	});
	if (p.isCancel(ready)) cancel();
	if (!ready) return null;
	p.log.info('Find your token at https://account.postmarkapp.com → Servers → your server → API Tokens.');
	const token = await p.password({
		message: 'Postmark Server API Token',
		validate: value => value?.trim() ? undefined : 'Enter a Postmark server token',
	});
	if (p.isCancel(token)) cancel();
	return token.trim();
}
