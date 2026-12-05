// The directory is the source of truth. Format uppercase spreadsheet labels only for display.
export function churchDisplayName(value) {
  if (!value || value !== value.toLocaleUpperCase('es-CO')) return value || '';
  return value.toLocaleLowerCase('es-CO').replace(/[\p{L}\p{N}]+/gu, (word, position) => {
    if (/^(ipuc|dane|ii|iii|iv|vi|vii|viii|ix|xi|xii)$/.test(word)) return word.toUpperCase();
    if (position && /^(a|al|con|de|del|el|en|la|las|los|por|y)$/.test(word)) return word;
    return word.charAt(0).toLocaleUpperCase('es-CO') + word.slice(1);
  });
}
