// Turns a change (before → after) into plain sentences for the activity log.
// Each sentence is written without the person's name; the log adds "Raghav …" in front.
import { venuesOf, splitKey, roomLabel } from './venues.js';

const q = s => `“${String(s || '').trim() || '—'}”`;
const rs = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const dshort = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const byId = list => new Map((list || []).filter(Boolean).map(x => [x.id, x]));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const changed = (a, b, fields) => fields.filter(([k]) => !same(a[k], b[k])).map(([, label]) => label);
const list = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];

// diff two arrays of {id,...}: calls added(x), removed(x), changed(old,new)
function diffList(before, after, fn) {
  const A = byId(before), B = byId(after);
  for (const [id, x] of B) if (!A.has(id)) fn.added && fn.added(x);
  for (const [id, x] of A) if (!B.has(id)) fn.removed && fn.removed(x);
  for (const [id, x] of B) if (A.has(id) && !same(A.get(id), x)) fn.changed && fn.changed(A.get(id), x);
}

function rooms(b, a) {
  const out = [];
  const where = (data, key) => { const [vid, rid] = splitKey(key); const v = venuesOf(data).find(x => x.id === vid) || venuesOf(b).find(x => x.id === vid);
    const r = v && v.rooms.find(x => x.id === rid); return `${roomLabel(r) || rid} at ${v ? v.name : 'a venue'}`; };
  const R0 = b.rooms || {}, R1 = a.rooms || {};
  for (const k of Object.keys(R1)) {
    const x = R1[k], o = R0[k];
    if (!o) { out.push(`allotted ${where(a, k)} to ${q(x.party)}${x.inD ? ` (${dshort(x.inD)} → ${dshort(x.outD)})` : ''}`); continue; }
    if (same(o, x)) continue;
    if (o.status !== x.status && x.status === 'in') out.push(`checked in ${q(x.party)} at ${where(a, k)}`);
    else if (o.status !== x.status && x.status === 'out') out.push(`checked out ${q(x.party)} from ${where(a, k)}`);
    else if (o.status !== x.status) out.push(`set ${where(a, k)} back to ${x.status === 'reserved' ? 'reserved' : x.status}`);
    const f = changed(o, x, [['party', 'family name'], ['guests', 'guest names'], ['count', 'number of people'], ['phone', 'phone number'], ['inD', 'check-in date'], ['outD', 'check-out date'], ['notes', 'notes']]);
    if (f.length) out.push(`updated ${list(f)} for ${where(a, k)} (${q(x.party)})`);
  }
  for (const k of Object.keys(R0)) if (!R1[k]) out.push(`vacated ${where(b, k)} (was ${q(R0[k].party)})`);
  const C0 = b.cap || {}, C1 = a.cap || {};
  for (const k of new Set([...Object.keys(C0), ...Object.keys(C1)])) if (!same(C0[k], C1[k])) out.push(`set capacity of ${where(a, k)} to ${C1[k] ?? 'default'}`);
  diffList(b.venues, a.venues, {
    added: v => out.push(`added venue ${q(v.name)} with ${v.rooms.length} room${v.rooms.length === 1 ? '' : 's'} (${dshort(v.from)} → ${dshort(v.to)})`),
    removed: v => out.push(`deleted venue ${q(v.name)}`),
    changed: (o, v) => {
      if (o.name !== v.name) out.push(`renamed venue ${q(o.name)} to ${q(v.name)}`);
      const f = changed(o, v, [['address', 'address'], ['from', 'check-in date'], ['to', 'check-out date']]);
      if (f.length) out.push(`changed ${list(f)} of venue ${q(v.name)}`);
      const r0 = new Set(o.rooms.map(r => r.label || r.id)), r1 = new Set(v.rooms.map(r => r.label || r.id));
      const add = [...r1].filter(x => !r0.has(x)), del = [...r0].filter(x => !r1.has(x));
      if (add.length) out.push(`added ${add.length === 1 ? 'room ' + q(add[0]) : add.length + ' rooms'} to ${q(v.name)}`);
      if (del.length) out.push(`removed ${del.length === 1 ? 'room ' + q(del[0]) : del.length + ' rooms'} from ${q(v.name)}`);
    },
  });
  return out;
}

function schedule(b, a) {
  const out = [];
  diffList(b.events, a.events, {
    added: e => out.push(`added function ${q(e.title)} on ${dshort(e.date)}${e.time ? ' at ' + t12(e.time) : ''}`),
    removed: e => out.push(`deleted function ${q(e.title)}`),
    changed: (o, e) => {
      if (o.status !== e.status) out.push(e.status === 'done' ? `marked ${q(e.title)} as done` : e.status === 'postponed' ? `postponed ${q(e.title)}` : e.status === 'cancelled' ? `cancelled ${q(e.title)}` : `set ${q(e.title)} back to planned`);
      if (o.title !== e.title) out.push(`renamed ${q(o.title)} to ${q(e.title)}`);
      const f = changed(o, e, [['date', 'date'], ['time', 'start time'], ['end', 'end time'], ['venue', 'venue'], ['side', 'side (groom/bride)'], ['dress', 'dress code'], ['duties', 'duties'], ['notes', 'notes'], ['private', 'family-only setting'], ['loc', 'map location'], ['extra', 'extra plates']]);
      if (f.length) out.push(`changed ${list(f)} of ${q(e.title)}`);
      diffList(o.nek, e.nek, {
        added: n => out.push(`added nek ${q(n.item)}${n.who ? ' by ' + n.who : ''}${+n.amt ? ' (' + rs(n.amt) + ')' : ''} to ${q(e.title)}`),
        removed: n => out.push(`removed nek ${q(n.item)}${n.who ? ' (' + n.who + ')' : ''} from ${q(e.title)}`),
        changed: (p, n) => {
          if (p.done !== n.done) out.push(`${n.done ? 'marked' : 'unmarked'} nek ${q(n.item)}${n.who ? ' (' + n.who + ')' : ''} as done in ${q(e.title)}`);
          if (+p.amt !== +n.amt) out.push(`changed shagun for ${q(n.item)} in ${q(e.title)} from ${rs(p.amt)} to ${rs(n.amt)}`);
          const g = changed(p, n, [['item', 'name'], ['who', 'person'], ['remarks', 'remarks']]);
          if (g.length) out.push(`changed ${list(g)} of nek ${q(n.item)} in ${q(e.title)}`);
        },
      });
    },
  });
  return out;
}

function tasks(b, a) {
  const out = [];
  diffList(b.items, a.items, {
    added: t => out.push(`added task ${q(t.title)}${t.due ? ' (due ' + dshort(t.due) + ')' : ''}`),
    removed: t => out.push(`deleted task ${q(t.title)}`),
    changed: (o, t) => {
      if (o.done !== t.done) out.push(t.done ? `completed task ${q(t.title)}` : `reopened task ${q(t.title)}`);
      const f = changed(o, t, [['title', 'title'], ['to', 'assignee'], ['who', 'assignee'], ['fn', 'function'], ['due', 'due date'], ['notes', 'notes']]);
      if (f.length) out.push(`changed ${list([...new Set(f)])} of task ${q(t.title)}`);
    },
  });
  return out;
}

function contacts(b, a) {
  const out = [];
  diffList(b.items, a.items, {
    added: c => out.push(`added contact ${q(c.name)}${c.role ? ' (' + c.role + ')' : ''}`),
    removed: c => out.push(`deleted contact ${q(c.name)}`),
    changed: (o, c) => {
      if (!!o.confirmed !== !!c.confirmed) out.push(`${c.confirmed ? 'marked' : 'unmarked'} ${q(c.name)} as confirmed`);
      if (!!o.paid !== !!c.paid) out.push(`${c.paid ? 'marked' : 'unmarked'} ${q(c.name)} as paid`);
      const f = changed(o, c, [['name', 'name'], ['role', 'role'], ['phone', 'phone number'], ['notes', 'notes']]);
      if (f.length) out.push(`updated ${list(f)} of contact ${q(c.name)}`);
    },
  });
  return out;
}

function checklists(b, a) {
  const out = [];
  diffList(b.lists, a.lists, {
    added: l => out.push(`created checklist ${q(l.name)}${(l.items || []).length ? ' with ' + l.items.length + ' items' : ''}`),
    removed: l => out.push(`deleted checklist ${q(l.name)}`),
    changed: (o, l) => {
      if (o.name !== l.name) out.push(`renamed checklist ${q(o.name)} to ${q(l.name)}`);
      const ticked = [], unticked = [];
      diffList(o.items, l.items, {
        added: i => out.push(`added ${q(i.text)} to ${q(l.name)}`),
        removed: i => out.push(`removed ${q(i.text)} from ${q(l.name)}`),
        changed: (p, i) => { if (p.done !== i.done) (i.done ? ticked : unticked).push(i.text); if (p.text !== i.text) out.push(`renamed ${q(p.text)} to ${q(i.text)} in ${q(l.name)}`); },
      });
      if (unticked.length === (o.items || []).length && unticked.length > 1) out.push(`unticked all items in ${q(l.name)}`);
      else if (unticked.length) out.push(`unticked ${list(unticked.map(q))} in ${q(l.name)}`);
      if (ticked.length) out.push(`ticked ${list(ticked.map(q))} in ${q(l.name)}`);
    },
  });
  return out;
}

const BY = { rooms, schedule, tasks, contacts, checklists };
export function describe(section, before, after) {
  try { return (BY[section] ? BY[section](before || {}, after || {}) : []).slice(0, 12); }
  catch (e) { return [`made changes in ${section}`]; }
}
