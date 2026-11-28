import { familyStubCache } from '../lib/seeds.mjs';

process.env.TEST_EMAIL = 'iamraghavgoyal@gmail.com';
process.env.TEST_NAME = 'Raghav';
process.env.TEST_CACHE = JSON.stringify(familyStubCache);
