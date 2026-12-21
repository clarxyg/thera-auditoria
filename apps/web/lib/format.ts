export const brl = (v: string) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/** Mantém "R$" e o número na mesma linha. */
export const semQuebra = (t: string) => t.replace(/R\$ /g, 'R$\u00a0');
export const data = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : 'não identificada');
