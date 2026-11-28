import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'manojkumarmitruka@gmail.com';
process.env.TEST_NAME = 'Manoj';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
