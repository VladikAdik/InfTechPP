import { useEffect, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { InputHTMLAttributes } from 'react';
import { stepNumber } from '../editor/numberWheel';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onWheel'> & {
   onWheelValue: (value: string) => void;
};

// Обычный текстовый ввод сохраняет поддержку запятой и промежуточного «−».
export function NumericInput({ onWheelValue, ...props }: Props) {
   const ref = useRef<HTMLInputElement>(null);
   const latest = useRef(onWheelValue);

   useLayoutEffect(() => {
      latest.current = onWheelValue;
   });

   useEffect(() => {
      const input = ref.current;

      if (!input) {
         return;
      }

      const handleWheel = (event: WheelEvent) => {
         if (
            document.activeElement !== input ||
            input.matches(':disabled') ||
            input.readOnly ||
            event.ctrlKey ||
            event.deltaY === 0
         ) {
            return;
         }

         // Активное поле получает колесо; страница одновременно не прокручивается.
         event.preventDefault();
         const result = stepNumber(
            input.value,
            event.deltaY < 0 ? 1 : -1,
            event.shiftKey,
         );

         if (result.ok) {
            // Следующий шаг должен видеть уже обновлённые число и модель.
            flushSync(() => latest.current(result.value));
         }
      };

      // Непассивный обработчик нужен, чтобы preventDefault действительно работал.
      input.addEventListener('wheel', handleWheel, { passive: false });

      return () => input.removeEventListener('wheel', handleWheel);
   }, []);

   return <input {...props} ref={ref} type="text" inputMode="decimal" />;
}
