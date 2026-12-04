// Qwik serializa su estado como una tabla: cada referencia es un índice en base 36.
export function table(objects) {
  const value = ref => (typeof ref === 'string' ? objects[parseInt(ref, 36)] : undefined);
  const records = objects.filter(item => item && typeof item === 'object' && !Array.isArray(item));
  return { value, records };
}
export function pageState(html) {
  const json = /<script type="qwik\/json"[^>]*>([\s\S]*?)<\/script>/u.exec(html)?.[1];
  if (!json) return undefined;
  try { return table(JSON.parse(json.replace(/\\x3C/gu, '<')).objs); } catch { return undefined; }
}
