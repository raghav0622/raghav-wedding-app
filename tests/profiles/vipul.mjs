import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'vipultorm@gmail.com';
process.env.TEST_NAME = 'Vipul';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
