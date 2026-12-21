import Decimal from 'decimal.js';
export const D = (v: string | number | null | undefined) => new Decimal(v ?? 0);
export const money = (v: Decimal) => v.toFixed(2);
export const brl = (v: Decimal | string) => {
  const [int, dec] = new Decimal(v).abs().toFixed(2).split('.');
  return `${new Decimal(v).isNegative() ? '-' : ''}R$ ${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
};
export { Decimal };
