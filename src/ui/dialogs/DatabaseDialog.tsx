import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { listDatabaseLayouts } from '../../io/database';

type Props = {
   mode: 'save' | 'open';
   onSubmit: (name: string) => Promise<string | null>;
   onClose: () => void;
};

export function DatabaseDialog({ mode, onSubmit, onClose }: Props) {
   const ref = useRef<HTMLDialogElement>(null);
   const [name, setName] = useState('');
   const [names, setNames] = useState<string[]>([]);
   const [listing, setListing] = useState(mode === 'open');
   const [submitting, setSubmitting] = useState(false);
   const [error, setError] = useState<string | null>(null);

   useEffect(() => {
      const dialog = ref.current;
      dialog?.showModal();

      return () => dialog?.close();
   }, []);

   useEffect(() => {
      if (mode === 'save') {
         return;
      }

      let closed = false;

      void listDatabaseLayouts().then((result) => {
         // Если окно закрыли до ответа, обновлять список уже некому.
         if (closed) {
            return;
         }

         if (result.ok) {
            setNames(result.value);
         } else {
            setError(result.error);
         }

         setListing(false);
      });

      return () => {
         closed = true;
      };
   }, [mode]);

   function changeName(value: string) {
      setName(value);
      setError(null);
   }

   async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (listing || submitting || !name.trim()) {
         return;
      }

      setError(null);
      setSubmitting(true);
      const message = await onSubmit(name.trim());
      setSubmitting(false);

      if (message) {
         setError(message);
      } else {
         onClose();
      }
   }

   return (
      <dialog
         ref={ref}
         aria-labelledby="database-dialog-title"
         onCancel={(event) => {
            event.preventDefault();

            if (!submitting) {
               onClose();
            }
         }}
      >
         <form onSubmit={submit}>
            <h2 id="database-dialog-title">
               {mode === 'save' ? 'Сохранить в базу' : 'Открыть из базы'}
            </h2>
            {mode === 'save' ? (
               <label className="property-field">
                  <span>Название компоновки</span>
                  <input
                     value={name}
                     onChange={(event) => changeName(event.target.value)}
                     disabled={submitting}
                  />
               </label>
            ) : (
               <label className="property-field">
                  <span>Компоновка</span>
                  <select
                     value={name}
                     onChange={(event) => changeName(event.target.value)}
                     disabled={submitting || names.length === 0}
                  >
                     <option value="" disabled>
                        {listing
                           ? 'Загрузка списка…'
                           : names.length > 0
                             ? 'Выберите компоновку'
                             : 'Нет сохранённых компоновок'}
                     </option>
                     {names.map((value) => (
                        <option key={value} value={value}>
                           {value}
                        </option>
                     ))}
                  </select>
               </label>
            )}
            {error && (
               <p className="error" role="alert">
                  {error}
               </p>
            )}
            <div className="dialog-actions">
               <button type="button" disabled={submitting} onClick={onClose}>
                  Отмена
               </button>
               <button type="submit" disabled={submitting || !name.trim()}>
                  {mode === 'save' ? 'Сохранить' : 'Открыть'}
               </button>
            </div>
         </form>
      </dialog>
   );
}
