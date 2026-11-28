import { viewerCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = '';
process.env.TEST_NAME = '';
process.env.TEST_CACHE = JSON.stringify(viewerCache);
