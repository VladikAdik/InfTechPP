import type { Result } from '../domain/types';
import { parseDecimal } from './input';

// Один шаг колеса меняет единицу, Shift позволяет подбирать десятые доли.
export function stepNumber(
   text: string,
   direction: 1 | -1,
   fine: boolean,
): Result<string> {
   const parsed = parseDecimal(text);

   if (!parsed.ok) {
      return parsed;
   }

   const step = fine ? 0.1 : 1;
   const next = Number((parsed.value + direction * step).toFixed(10));

   if (!Number.isFinite(next)) {
      return { ok: false, error: 'Число слишком большое' };
   }

   return { ok: true, value: String(next) };
}
