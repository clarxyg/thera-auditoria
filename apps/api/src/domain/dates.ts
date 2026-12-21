/** Normaliza 'DD/MM/YYYY' (origem) ou ISO para 'YYYY-MM-DD', que compara corretamente como texto. */
export function toIso(value: string): string {
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  const iso = br ? `${br[3]}-${br[2]}-${br[1]}` : value.trim().slice(0, 10);
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Data inválida na origem: "${value}"`);
  }
  return iso;
}
export const br = (iso: string) => iso.split('-').reverse().join('/');
