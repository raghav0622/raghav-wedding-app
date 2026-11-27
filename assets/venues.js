// Venues for guest stays. Aggarwal Sadan is built in (with its floor plan);
// more venues are added from the Rooms page and stored in the rooms section as `venues`.
// Allotments live in rooms.rooms keyed by: Aggarwal Sadan → room id ("207"), other venues → "<venueId>~<roomId>".
const R = (id, beds, label) => ({ id, beds, label });
export const AS = {
  id: 'as', name: 'Aggarwal Sadan', address: 'Padampur bypass road, Sri Ganganagar', from: '2026-12-10', to: '2026-12-13', builtin: true,
  floors: [
    { name: 'First block', tag: 'Rooms 101–110', left: [R('105', '1+1'), R('104', '1+1'), R('103', '2+1'), R('102', '2+1'), R('101', '', 'Office'), R('HALL', '', "Hall 20'×20'")],
      right: [R('106', '2+1'), R('107', '2+1'), R('108', '2+2'), R('109', '2+1'), R('110', '2+2+2'), null] },
    // 11 rooms: 201–206 on the left, 207–211 on the right
    { name: 'Second block', tag: 'Rooms 201–211', left: [R('206', '2+1'), R('205', '1+1'), R('204', '1+1'), R('203', '2+1'), R('202', '2+1'), R('201', '2+1')],
      right: [R('207', '2+1'), R('208', '2+1'), R('209', '2+2'), R('210', '2+1'), R('211', '2+2+2'), null] },
  ],
};
AS.rooms = AS.floors.flatMap(f => [...f.left, ...f.right]).filter(Boolean);

// bride's side has its own venues only (Aggarwal Sadan is the groom's side's)
export const venuesOf = data => data && data.side === 'bride' ? (data.venues || []) : [AS, ...((data && data.venues) || [])];
export const keyOf = (v, roomId) => v.id === 'as' ? roomId : `${v.id}~${roomId}`;
export const splitKey = key => key.includes('~') ? key.split('~') : ['as', key];
export const venueOfKey = (data, key) => { const [vid] = splitKey(key); return venuesOf(data).find(v => v.id === vid); };
export const roomOfKey = (data, key) => { const [vid, rid] = splitKey(key); const v = venuesOf(data).find(x => x.id === vid); return v && v.rooms.find(r => r.id === rid); };
export const roomLabel = r => { if (!r) return ''; const t = r.label || (r.id === 'HALL' ? 'Hall' : r.id); return /^\d+$/.test(t) ? 'Room ' + t : t; };
export const bedsSum = r => r && r.beds ? String(r.beds).split('+').reduce((a, x) => a + (+x || 0), 0) : 0;
export const capOf = (data, key, r) => { const c = data && data.cap && data.cap[key]; return (c != null && c !== '') ? +c : (+(r && r.cap) || bedsSum(r)); };
// list of dates from check-in day to check-out day (inclusive)
export const daysOf = v => { const out = []; if (!v.from || !v.to) return out; const d = new Date(v.from + 'T00:00:00'); const end = new Date(v.to + 'T00:00:00');
  while (d <= end && out.length < 40) { out.push(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); } return out; };
// all allotment keys that belong to a venue
export const keysOf = (data, v) => Object.keys((data && data.rooms) || {}).filter(k => splitKey(k)[0] === v.id && v.rooms.some(r => r.id === splitKey(k)[1]));
export const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'room';
