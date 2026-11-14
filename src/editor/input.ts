import type { Result } from '../domain/types';

/** Пустая строка и промежуточный «−» не превращаются в ноль. */
export function parseDecimal(text: string): Result<number> {
   const value = text.trim();

   if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value)) {
      return { ok: false, error: 'Введите число, например 12,5' };
   }

   const number = Number(value.replace(',', '.'));

   return Number.isFinite(number)
      ? { ok: true, value: number }
      : { ok: false, error: 'Число слишком большое' };
}
