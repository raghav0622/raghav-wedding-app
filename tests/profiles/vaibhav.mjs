import { brideSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'vaibhavmitruka8654@gmail.com';
process.env.TEST_NAME = 'Vaibhav';
process.env.TEST_CACHE = JSON.stringify(brideSessionCache);
