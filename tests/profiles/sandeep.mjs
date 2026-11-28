import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'sandeepmitruka6@gmail.com';
process.env.TEST_NAME = 'Sandeep';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
