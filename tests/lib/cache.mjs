export const KEY = 'raghavkimehak:v3';

export function phone() {
  return JSON.parse(localStorage.getItem(KEY) || '{}');
}

export function doc(name) {
  const row = phone()[name];
  return row ? row.data : undefined;
}
