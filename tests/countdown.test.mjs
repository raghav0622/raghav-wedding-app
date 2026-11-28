import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');
const dates = html.match(/const target=new Date\('([^']+)'\), weddingEnd=new Date\('([^']+)'\)/);

function classify(now) {
  assert.ok(dates, 'countdown dates in index.html');
  const target = new Date(dates[1]);
  const weddingEnd = new Date(dates[2]);
  const s = (target - now) / 1000;
  if (s <= 0) return { phase: now < weddingEnd ? 'today' : 'married' };
  return {
    phase: 'count',
    days: Math.floor(s / 86400),
    hours: Math.floor(s % 86400 / 3600),
    minutes: Math.floor(s % 3600 / 60),
    seconds: Math.floor(s % 60),
  };
}

test('the home page countdown boundaries match its conditions', () => {
  assert.match(html, /if\(s<=0\)/);
  assert.match(html, /now<weddingEnd/);
  assert.match(html, /Today!/);
  assert.match(html, /Married/);
  assert.match(html, /Math\.floor\(s\/86400\),Math\.floor\(s%86400\/3600\),Math\.floor\(s%3600\/60\),Math\.floor\(s%60\)/);
  const target = new Date(dates[1]);
  const weddingEnd = new Date(dates[2]);
  assert.ok(target < weddingEnd);
  const span = (1 * 86400 + 2 * 3600 + 3 * 60 + 4) * 1000;
  assert.deepEqual(classify(new Date(target.getTime() - span)), { phase: 'count', days: 1, hours: 2, minutes: 3, seconds: 4 });
  assert.deepEqual(classify(new Date(target.getTime() - 999)), { phase: 'count', days: 0, hours: 0, minutes: 0, seconds: 0 });
  assert.deepEqual(classify(new Date(target.getTime())), { phase: 'today' });
  assert.deepEqual(classify(new Date(target.getTime() + 1)), { phase: 'today' });
  assert.deepEqual(classify(new Date(weddingEnd.getTime() - 1)), { phase: 'today' });
  assert.deepEqual(classify(new Date(weddingEnd.getTime())), { phase: 'married' });
  assert.deepEqual(classify(new Date(weddingEnd.getTime() + 86400000)), { phase: 'married' });
});
