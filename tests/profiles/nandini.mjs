import { groomSessionCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'nandinigoyal000@gmail.com';
process.env.TEST_NAME = 'Nandini';
process.env.TEST_CACHE = JSON.stringify(groomSessionCache);
