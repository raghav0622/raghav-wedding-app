import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'nanumitruka@gmail.com';
process.env.TEST_NAME = 'Nanu';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
