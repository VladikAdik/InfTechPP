import { EPS_MM } from '../geometry/bounds';
import { getBounds, getWorldVertices } from '../geometry/shapes';
import type { Element2D, LayoutDocument, Result } from './types';
import { validateDocument } from './validation';

export function arrangeInRows(
   document: LayoutDocument,
   gap: number,
): Result<LayoutDocument> {
   if (!Number.isFinite(gap) || gap < 0) {
      return { ok: false, error: 'Минимальный зазор должен быть числом от 0 мм' };
   }

   const count = document.elements.length;

   if (count === 0) {
      return { ok: true, value: document };
   }

   const { width, height } = document.board;
   // Допуск учитывает накопление погрешности после сложения размеров и зазоров.
   const rounding = Number.EPSILON * Math.max(4, count);
   const rightLimit = width + Math.min(EPS_MM, width * rounding);
   const bottomLimit = height + Math.min(EPS_MM, height * rounding);
   const elements: Element2D[] = [];
   let left = 0;
   let top = 0;
   let rowHeight = 0;

   for (const element of document.elements) {
      // Берём габариты повёрнутой детали относительно её центра.
      const centered = { ...element, pose: { ...element.pose, center: { x: 0, y: 0 } } };
      const bounds = getBounds(getWorldVertices(centered));

      if (left > 0 && left + bounds.width > rightLimit) {
         // Новый ряд начинается после самой высокой детали предыдущего ряда и зазора.
         left = 0;
         top += rowHeight + gap;
         rowHeight = 0;
      }

      if (bounds.width > rightLimit || top + bounds.height > bottomLimit) {
         return {
            ok: false,
            error: `Детали не помещаются при построчной расстановке. Помещается ${elements.length} из ${count}.`,
         };
      }

      // Совмещаем левый верхний угол габаритов с текущей позицией в ряду.
      const x = left - bounds.minX;
      const y = top - bounds.minY;
      const sameCenter = x === element.pose.center.x && y === element.pose.center.y;
      elements.push(
         sameCenter ? element : { ...element, pose: { ...element.pose, center: { x, y } } },
      );

      left += bounds.width + gap;
      rowHeight = Math.max(rowHeight, bounds.height);
   }

   if (elements.every((element, index) => element === document.elements[index])) {
      return { ok: true, value: document };
   }

   // Проверяем всю компоновку перед применением новых координат.
   return validateDocument({ ...document, elements });
}
