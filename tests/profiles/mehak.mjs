import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'mehakmitruka@gmail.com';
process.env.TEST_NAME = 'Mehak';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
