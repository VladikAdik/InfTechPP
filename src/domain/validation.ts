import { isInsideBoard } from '../geometry/bounds';
import { getBounds } from '../geometry/shapes';
import { isStrictlyConvex } from '../geometry/polygon';
import type { Board2D, Element2D, LayoutDocument, Result, Shape2D } from './types';

const isPositiveFinite = (value: number) => Number.isFinite(value) && value > 0;

export function validateShape(shape: Shape2D): Result<Shape2D> {
   if (shape.kind === 'rectangle') {
      if (!isPositiveFinite(shape.width) || !isPositiveFinite(shape.height)) {
         return { ok: false, error: 'Размеры детали должны быть положительными числами' };
      }
   } else {
      if (!isStrictlyConvex(shape.vertices)) {
         return {
            ok: false,
            error: 'Нужен выпуклый многоугольник из 3–64 вершин по порядку обхода, без повторов, пересечений и вырожденных углов',
         };
      }

      const bounds = getBounds(shape.vertices);
      const tolerance = Math.max(bounds.width, bounds.height) * 1e-9;

      if (
         Math.abs(bounds.minX + bounds.maxX) / 2 > tolerance ||
         Math.abs(bounds.minY + bounds.maxY) / 2 > tolerance
      ) {
         return {
            ok: false,
            error: 'Местные вершины должны быть расположены относительно центра габаритов',
         };
      }
   }

   return { ok: true, value: shape };
}

export function validateBoard(board: Board2D): Result<Board2D> {
   if (!isPositiveFinite(board.width) || !isPositiveFinite(board.height)) {
      return {
         ok: false,
         error: 'Размеры панели должны быть положительными числами',
      };
   }

   return { ok: true, value: board };
}

export function validateElement(element: Element2D, board: Board2D): Result<Element2D> {
   if (!Number.isSafeInteger(element.id) || element.id <= 0) {
      return { ok: false, error: 'Недопустимый идентификатор детали' };
   }

   if (!element.name.trim() || Array.from(element.name).length > 80) {
      return {
         ok: false,
         error: 'Название должно содержать от 1 до 80 символов',
      };
   }

   const shape = validateShape(element.shape);

   if (!shape.ok) {
      return shape;
   }

   if (
      ![element.pose.center.x, element.pose.center.y, element.pose.angleDeg].every(
         Number.isFinite,
      )
   ) {
      return {
         ok: false,
         error: 'Координаты и угол должны быть конечными числами',
      };
   }

   if (element.pose.angleDeg < 0 || element.pose.angleDeg >= 360) {
      return { ok: false, error: 'Угол должен быть в диапазоне от 0 до 360°' };
   }

   if (!isInsideBoard(element, board)) {
      return {
         ok: false,
         error: `Деталь «${element.name}» выходит за границы панели`,
      };
   }

   return { ok: true, value: element };
}

export function validateDocument(document: LayoutDocument): Result<LayoutDocument> {
   const board = validateBoard(document.board);

   if (!board.ok) {
      return board;
   }

   if (document.schemaVersion !== 1 || document.units !== 'mm') {
      return { ok: false, error: 'Неподдерживаемая схема компоновки' };
   }

   // Проверяем и каждую деталь, и общие ограничения всего документа.
   const ids = new Set<number>();

   for (const element of document.elements) {
      if (ids.has(element.id)) {
         return { ok: false, error: 'Идентификаторы деталей повторяются' };
      }

      ids.add(element.id);
      const result = validateElement(element, document.board);

      if (!result.ok) {
         return result;
      }
   }

   return { ok: true, value: document };
}
