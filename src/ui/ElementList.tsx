import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Element2D } from '../domain/types';
import { parseDecimal } from '../editor/input';
import { getShapeSize } from '../geometry/shapes';
import { NumericInput } from './NumericInput';

type Props = {
   elements: readonly Element2D[];
   selectedId: number | null;
   onSelect: (id: number) => void;
   onAdd: () => void;
   onArrange: (gap: number) => void;
   disabled?: boolean;
};

export function ElementList({
   elements,
   selectedId,
   onSelect,
   onAdd,
   onArrange,
   disabled = false,
}: Props) {
   const [gap, setGap] = useState('10');
   const [invalidGap, setInvalidGap] = useState(false);

   function changeGap(value: string) {
      setGap(value);
      setInvalidGap(false);
   }

   function arrange(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (disabled || elements.length === 0) {
         return;
      }

      const result = parseDecimal(gap);

      if (!result.ok || result.value < 0) {
         setInvalidGap(true);

         return;
      }

      onArrange(result.value);
   }

   return (
      <aside className="element-list" aria-label="Список деталей">
         <h2>
            Элементы <span>{elements.length}</span>
         </h2>
         <button className="add-element" onClick={onAdd} disabled={disabled}>
            Добавить деталь
         </button>
         <form className="arrange-form" onSubmit={arrange}>
            <label className="property-field">
               <span>Минимальный зазор, мм</span>
               <NumericInput
                  value={gap}
                  onChange={(event) => changeGap(event.target.value)}
                  onWheelValue={changeGap}
                  disabled={disabled}
                  aria-invalid={invalidGap}
                  aria-describedby={invalidGap ? 'arrange-gap-error' : undefined}
               />
            </label>
            {invalidGap && (
               <p className="error" role="alert" id="arrange-gap-error">
                  Введите зазор в миллиметрах, 0 или больше.
               </p>
            )}
            <button type="submit" disabled={disabled || elements.length === 0}>
               Расставить автоматически
            </button>
         </form>
         <div className="elements">
            {elements.map((element) => {
               const size = getShapeSize(element.shape);

               return (
                  <button
                     key={element.id}
                     className={`element-item ${selectedId === element.id ? 'active' : ''}`}
                     aria-pressed={selectedId === element.id}
                     onClick={() => onSelect(element.id)}
                     disabled={disabled}
                  >
                     <svg viewBox="0 0 20 16" aria-hidden="true">
                        {element.shape.kind === 'rectangle' ? (
                           <rect x="1" y="2" width="18" height="12" />
                        ) : (
                           <polygon points="10,1 19,6 16,15 4,15 1,6" />
                        )}
                     </svg>
                     <span>
                        {element.name}
                        <small>
                           {size.width.toLocaleString('ru-RU')} ×{' '}
                           {size.height.toLocaleString('ru-RU')} мм
                        </small>
                     </span>
                  </button>
               );
            })}
         </div>
      </aside>
   );
}
