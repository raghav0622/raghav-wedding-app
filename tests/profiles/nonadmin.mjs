import { viewerCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'guest@example.com';
process.env.TEST_NAME = 'Guest';
process.env.TEST_CACHE = JSON.stringify(viewerCache);
