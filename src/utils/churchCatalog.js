export const foldChurch = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

let catalog;
export function directoryRow([id, district, nombre, city, department]) {
  return {id, district, nombre, city, department, label:foldChurch(nombre), terms:foldChurch([nombre,city,department,'Distrito',district].join(' '))};
}
export async function officialChurches() {
  if (!catalog) catalog = import('../data/ipuc-catalog.json').then(({ default: rows }) =>
    rows.map(directoryRow)).catch(error => { catalog = null; throw error; });
  return catalog;
}

export function findChurches(rows, query, district = '') {
  const q = foldChurch(query);
  if (q.length < 2) return [];
  const words = q.split(' ').filter(w => w !== 'ipuc');
  if (!words.length) return [];
  return rows.filter(row => (!district || String(row.district) === String(district)) && words.every(w => row.terms.includes(w)))
    .sort((a,b) => Number(b.label.startsWith(q)) - Number(a.label.startsWith(q)) ||
      Number(b.label.includes(q)) - Number(a.label.includes(q)) || a.nombre.localeCompare(b.nombre,'es'));
}
