import { normalizeAngle } from '../geometry/matrix2d';
import { getShapeSize, resizeShape, sameShape } from '../geometry/shapes';
import type { Board2D, Element2D, ElementPatch, LayoutDocument, Result } from './types';
import { validateDocument } from './validation';

export function addElement(
   document: LayoutDocument,
   element: Element2D,
): Result<LayoutDocument> {
   return validateDocument({
      ...document,
      elements: [...document.elements, element],
   });
}

export function updateElement(
   document: LayoutDocument,
   id: number,
   patch: ElementPatch,
): Result<LayoutDocument> {
   const original = document.elements.find((element) => element.id === id);

   if (!original) {
      return { ok: false, error: 'Деталь не найдена' };
   }

   const currentSize = getShapeSize(original.shape);
   const width = patch.width ?? currentSize.width;
   const height = patch.height ?? currentSize.height;

   if (![width, height].every((value) => Number.isFinite(value) && value > 0)) {
      return { ok: false, error: 'Размеры детали должны быть положительными числами' };
   }

   // Сначала проверяем копию с изменениями; исходная деталь остаётся прежней.
   const candidate: Element2D = {
      ...original,
      name: patch.name?.trim() ?? original.name,
      shape: resizeShape(original.shape, width, height),
      pose: {
         center: {
            x: patch.centerX ?? original.pose.center.x,
            y: patch.centerY ?? original.pose.center.y,
         },
         angleDeg: normalizeAngle(patch.angleDeg ?? original.pose.angleDeg),
      },
   };

   const result = validateDocument({
      ...document,
      elements: document.elements.map((element) =>
         element.id === id ? candidate : element,
      ),
   });

   if (!result.ok) {
      return result;
   }

   // Повторный ввод тех же значений не считается новым изменением.
   const unchanged =
      candidate.name === original.name &&
      sameShape(candidate.shape, original.shape) &&
      candidate.pose.center.x === original.pose.center.x &&
      candidate.pose.center.y === original.pose.center.y &&
      candidate.pose.angleDeg === original.pose.angleDeg;

   return { ok: true, value: unchanged ? document : result.value };
}

export function removeElement(document: LayoutDocument, id: number): LayoutDocument {
   const elementExists = document.elements.some((element) => element.id === id);

   if (!elementExists) {
      return document;
   }

   return {
      ...document,
      elements: document.elements.filter((element) => element.id !== id),
   };
}

export function resizeBoard(
   document: LayoutDocument,
   board: Board2D,
): Result<LayoutDocument> {
   const result = validateDocument({ ...document, board });

   if (!result.ok) {
      return result;
   }

   const sameSize =
      document.board.width === board.width && document.board.height === board.height;

   return { ok: true, value: sameSize ? document : result.value };
}
