import type { Element2D, LayoutDocument, Point2D, Result, Shape2D } from './types';
import { validateDocument } from './validation';

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
   return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPoint(value: unknown): value is Point2D {
   return isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';
}

function isShape(value: unknown): value is Shape2D {
   if (!isRecord(value)) {
      return false;
   }

   if (value.kind === 'rectangle') {
      return typeof value.width === 'number' && typeof value.height === 'number';
   }

   return (
      value.kind === 'polygon' &&
      Array.isArray(value.vertices) &&
      Array.from(value.vertices).every(isPoint)
   );
}

function isElement(value: unknown): value is Element2D {
   return (
      isRecord(value) &&
      typeof value.id === 'number' &&
      typeof value.name === 'string' &&
      isShape(value.shape) &&
      isRecord(value.pose) &&
      isPoint(value.pose.center) &&
      typeof value.pose.angleDeg === 'number'
   );
}

// Независимая копия только предметных данных. Объекты UI и Konva сюда не попадают.
export function copyDocument(document: LayoutDocument): LayoutDocument {
   return {
      schemaVersion: document.schemaVersion,
      units: document.units,
      board: { width: document.board.width, height: document.board.height },
      elements: document.elements.map((element) => ({
         id: element.id,
         name: element.name,
         shape:
            element.shape.kind === 'rectangle'
               ? {
                    kind: 'rectangle',
                    width: element.shape.width,
                    height: element.shape.height,
                 }
               : {
                    kind: 'polygon',
                    vertices: element.shape.vertices.map((point) => ({
                       x: point.x,
                       y: point.y,
                    })),
                 },
         pose: {
            center: { x: element.pose.center.x, y: element.pose.center.y },
            angleDeg: element.pose.angleDeg,
         },
      })),
   };
}

// Граница для будущего модуля файлов: принимает объект, не читает и не разбирает файлы.
export function prepareDocument(input: unknown): Result<LayoutDocument> {
   if (!isRecord(input) || input.schemaVersion !== 1 || input.units !== 'mm') {
      return { ok: false, error: 'Неподдерживаемая версия или единицы компоновки' };
   }

   const board = input.board;

   if (
      !isRecord(board) ||
      typeof board.width !== 'number' ||
      typeof board.height !== 'number' ||
      !Array.isArray(input.elements) ||
      !Array.from(input.elements).every(isElement)
   ) {
      return { ok: false, error: 'Некорректная структура компоновки' };
   }

   const document: LayoutDocument = {
      schemaVersion: 1,
      units: 'mm',
      board: { width: board.width, height: board.height },
      elements: input.elements,
   };
   const result = validateDocument(document);

   if (!result.ok) {
      return result;
   }

   // Не оставляем ссылок на переданный объект: последующие изменения ему не повредят.
   return { ok: true, value: copyDocument(result.value) };
}
