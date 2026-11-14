import type {
   Board2D,
   Element2D,
   ElementDraft,
   LayoutDocument,
   Point2D,
   Result,
} from './types';
import { centerVertices, isStrictlyConvex } from '../geometry/polygon';
import { validateElement } from './validation';
import { normalizeAngle } from '../geometry/matrix2d';

export const DEFAULT_BOARD: Board2D = { width: 800, height: 600 };

export function createEmptyDocument(board: Board2D = DEFAULT_BOARD): LayoutDocument {
   return { schemaVersion: 1, units: 'mm', board: { ...board }, elements: [] };
}

export function createElement(
   id: number,
   board: Board2D,
   draft: ElementDraft,
): Result<Element2D> {
   if (draft.shape.kind === 'polygon' && !isStrictlyConvex(draft.shape.vertices)) {
      return {
         ok: false,
         error: 'Контур должен быть выпуклым, без повторов и пересечений',
      };
   }

   // Обе формы проверяются сразу с указанными размером, положением и углом.
   return validateElement(
      {
         id,
         name: draft.name.trim(),
         shape:
            draft.shape.kind === 'rectangle'
               ? { ...draft.shape }
               : { kind: 'polygon', vertices: centerVertices(draft.shape.vertices) },
         pose: {
            center: { ...draft.pose.center },
            angleDeg: normalizeAngle(draft.pose.angleDeg),
         },
      },
      board,
   );
}

export function createPolygon(
   id: number,
   board: Board2D,
   vertices: readonly Point2D[],
   name: string,
): Result<Element2D> {
   if (!isStrictlyConvex(vertices)) {
      return {
         ok: false,
         error: 'Укажите 3–64 вершины выпуклого контура по порядку обхода. Повторы, пересечения и вершины на одной прямой недопустимы',
      };
   }

   // Центр габаритов становится началом местной системы, положение — центром панели.
   return validateElement(
      {
         id,
         name: name.trim(),
         shape: { kind: 'polygon', vertices: centerVertices(vertices) },
         pose: { center: { x: board.width / 2, y: board.height / 2 }, angleDeg: 0 },
      },
      board,
   );
}

export function createRectangle(id: number, board: Board2D): Element2D {
   // Новая деталь появляется в центре панели с исходными размерами.
   return {
      id,
      name: `Деталь ${id}`,
      shape: { kind: 'rectangle', width: 100, height: 60 },
      pose: { center: { x: board.width / 2, y: board.height / 2 }, angleDeg: 0 },
   };
}
