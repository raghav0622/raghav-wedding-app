import { groomSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'cgoyal200@gmail.com';
process.env.TEST_NAME = 'C. Goyal';
process.env.TEST_CACHE = JSON.stringify(groomSessionCache);
