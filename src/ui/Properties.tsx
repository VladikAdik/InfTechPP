import { useState } from 'react';
import type { Element2D, ElementPatch } from '../domain/types';
import { parseDecimal } from '../editor/input';
import { PropertyField } from './PropertyField';
import { getShapeSize } from '../geometry/shapes';

type Props = {
   element: Element2D;
   onChange: (patch: ElementPatch) => string | null;
   onDelete: () => void;
   disabled?: boolean;
};

// Панель связывает поля с параметрами выбранной детали.
export function Properties({ element, onChange, onDelete, disabled = false }: Props) {
   const [rotationError, setRotationError] = useState<string | null>(null);
   const size = getShapeSize(element.shape);

   function updateNumber(
      field: Exclude<keyof ElementPatch, 'name'>,
      text: string,
   ): string | null {
      const result = parseDecimal(text);

      if (!result.ok) {
         return result.error;
      }

      return onChange({ [field]: result.value });
   }

   function rotate(delta: number) {
      setRotationError(onChange({ angleDeg: element.pose.angleDeg + delta }));
   }

   return (
      <>
         <h2>Свойства</h2>
         <fieldset className="property-fields" disabled={disabled}>
            <PropertyField
               label="Название"
               value={element.name}
               onCommit={(name) => onChange({ name })}
            />
            <div className="pair">
               <PropertyField
                  label="Ширина, мм"
                  value={size.width}
                  onCommit={(text) => updateNumber('width', text)}
               />
               <PropertyField
                  label="Высота, мм"
                  value={size.height}
                  onCommit={(text) => updateNumber('height', text)}
               />
            </div>
            <div className="pair">
               <PropertyField
                  label="Центр X, мм"
                  value={element.pose.center.x}
                  onCommit={(text) => updateNumber('centerX', text)}
               />
               <PropertyField
                  label="Центр Y, мм"
                  value={element.pose.center.y}
                  onCommit={(text) => updateNumber('centerY', text)}
               />
            </div>
            <PropertyField
               label="Угол, °"
               value={element.pose.angleDeg}
               onCommit={(text) => updateNumber('angleDeg', text)}
            />
            <div className="rotation-buttons">
               <button onClick={() => rotate(-90)}>−90°</button>
               <button onClick={() => rotate(90)}>+90°</button>
            </div>
         </fieldset>
         {rotationError && (
            <p className="error" role="alert">
               {rotationError}
            </p>
         )}
         <button className="delete-element" onClick={onDelete} disabled={disabled}>
            Удалить
         </button>
      </>
   );
}
