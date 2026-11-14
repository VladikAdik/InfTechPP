import { useEffect, useRef, useState } from 'react';
import type { FormEvent, SyntheticEvent } from 'react';
import type { Board2D } from '../../domain/types';
import { parseDecimal } from '../../editor/input';
import { NumericInput } from '../NumericInput';

type Props = {
   mode: 'new' | 'resize';
   board: Board2D;
   onSubmit: (board: Board2D) => string | null;
   onClose: () => void;
};

export function BoardDialog({ mode, board, onSubmit, onClose }: Props) {
   const ref = useRef<HTMLDialogElement>(null);
   const [error, setError] = useState<string | null>(null);
   const [fields, setFields] = useState({
      width: String(board.width),
      height: String(board.height),
   });

   useEffect(() => {
      const dialog = ref.current;
      dialog?.showModal();

      return () => dialog?.close();
   }, []);

   function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      // Сначала разбираем оба значения, затем передаём готовый размер панели.
      const form = new FormData(event.currentTarget);
      const width = parseDecimal(String(form.get('width') ?? ''));
      const height = parseDecimal(String(form.get('height') ?? ''));

      if (!width.ok || !height.ok) {
         setError('Введите корректные размеры панели');

         return;
      }

      setError(onSubmit({ width: width.value, height: height.value }));
   }

   function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
      event.preventDefault();
      onClose();
   }

   function changeSize(field: 'width' | 'height', value: string, wheel = false) {
      if (wheel && Number(value) <= 0) {
         setError('Размеры панели должны быть положительными числами');

         return;
      }

      setFields((current) => ({ ...current, [field]: value }));
      setError(null);
   }

   return (
      <dialog ref={ref} onCancel={handleCancel} aria-labelledby="board-dialog-title">
         <form onSubmit={handleSubmit}>
            <h2 id="board-dialog-title">
               {mode === 'new' ? 'Новая компоновка' : 'Размеры панели'}
            </h2>
            <div className="pair">
               <label className="property-field">
                  <span>Ширина, мм</span>
                  <NumericInput
                     name="width"
                     value={fields.width}
                     onChange={(event) => changeSize('width', event.target.value)}
                     onWheelValue={(value) => changeSize('width', value, true)}
                     required
                  />
               </label>
               <label className="property-field">
                  <span>Высота, мм</span>
                  <NumericInput
                     name="height"
                     value={fields.height}
                     onChange={(event) => changeSize('height', event.target.value)}
                     onWheelValue={(value) => changeSize('height', value, true)}
                     required
                  />
               </label>
            </div>
            {error && (
               <p className="error" role="alert">
                  {error}
               </p>
            )}
            <div className="dialog-actions">
               <button type="button" onClick={onClose}>
                  Отмена
               </button>
               <button type="submit">Применить</button>
            </div>
         </form>
      </dialog>
   );
}
