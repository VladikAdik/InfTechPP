import type { Element2D } from '../domain/types';
import { getShapeSize } from '../geometry/shapes';

type Props = {
   elements: readonly Element2D[];
   selectedId: number | null;
   onSelect: (id: number) => void;
   onAdd: () => void;
   disabled?: boolean;
};

export function ElementList({
   elements,
   selectedId,
   onSelect,
   onAdd,
   disabled = false,
}: Props) {
   return (
      <aside className="element-list" aria-label="Список деталей">
         <h2>
            Элементы <span>{elements.length}</span>
         </h2>
         <button className="add-element" onClick={onAdd} disabled={disabled}>
            Добавить деталь
         </button>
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
