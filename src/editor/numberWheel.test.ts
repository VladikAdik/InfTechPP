import { describe, expect, it } from 'vitest';
import { stepNumber } from './numberWheel';

describe('Изменение числа колёсиком', () => {
   it('увеличивает и уменьшает введённое число, поддерживая запятую', () => {
      expect(stepNumber('120,5', 1, false)).toEqual({ ok: true, value: '121.5' });
      expect(stepNumber('120,5', -1, false)).toEqual({ ok: true, value: '119.5' });
   });

   it('подбирает десятые доли без накопления дробной погрешности', () => {
      let value = '0';

      for (let index = 0; index < 10; index++) {
         const next = stepNumber(value, 1, true);

         if (!next.ok) {
            throw new Error(next.error);
         }

         value = next.value;
      }

      expect(value).toBe('1');
      expect(stepNumber('0', -1, true)).toEqual({ ok: true, value: '-0.1' });
   });

   it.each(['', '-', 'abc', '1,2,3'])(
      'не превращает незавершённый ввод %j в число',
      (text) => {
         expect(stepNumber(text, 1, false).ok).toBe(false);
      },
   );
});
