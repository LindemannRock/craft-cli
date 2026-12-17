import path from 'node:path';

export const starter = path.resolve(process.env.CRAFT_STARTER_ROOT || path.join(import.meta.dirname, '../../../starter'));
