import { useEffect, useId, useState } from 'react';
import type { ChangeEvent, InputHTMLAttributes, KeyboardEvent } from 'react';
import { NumericInput } from './NumericInput';

type Props = {
   label: string;
   value: number | string;
   onCommit: (value: string) => string | null;
};

// Поле хранит черновик отдельно от уже принятого значения детали.
export function PropertyField({ label, value, onCommit }: Props) {
   const errorId = useId();
   const [draft, setDraft] = useState(String(value));
   const [error, setError] = useState<string | null>(null);

   useEffect(() => {
      setDraft(String(value));
      setError(null);
   }, [value]);

   function commitDraft() {
      if (draft === String(value)) {
         // Отклонённый шаг колеса не делает само принятое число недопустимым.
         setError(null);
         return;
      }

      const issue = onCommit(draft);
      setError(issue);

      if (!issue) {
         setDraft(draft.trim());
      }
   }

   function handleChange(event: ChangeEvent<HTMLInputElement>) {
      setDraft(event.target.value);
      setError(null);
   }

   function applyWheel(value: string) {
      // Колесо применяет значение сразу, не дожидаясь Enter или потери фокуса.
      const issue = onCommit(value);
      setError(issue);

      if (!issue) {
         setDraft(value);
      }
   }

   function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (event.key === 'Enter') {
         event.preventDefault();
         // Выход из поля вызывает onBlur: значение применяется один раз.
         event.currentTarget.blur();
      }

      if (event.key === 'Escape') {
         event.preventDefault();
         setDraft(String(value));
         setError(null);
      }
   }

   const inputProps: InputHTMLAttributes<HTMLInputElement> = {
      value: draft,
      'aria-label': label,
      'aria-describedby': error ? errorId : undefined,
      'aria-invalid': Boolean(error),
      onChange: handleChange,
      onBlur: commitDraft,
      onKeyDown: handleKeyDown,
   };

   return (
      <label className="property-field">
         <span>{label}</span>
         {typeof value === 'number' ? (
            <NumericInput {...inputProps} onWheelValue={applyWheel} />
         ) : (
            <input {...inputProps} />
         )}
         {error && (
            <small id={errorId} className="error" role="alert">
               {error}
            </small>
         )}
      </label>
   );
}
