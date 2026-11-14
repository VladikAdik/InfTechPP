import { describe, expect, it } from 'vitest';
import { createEmptyDocument, createPolygon, createRectangle } from './defaults';
import { prepareDocument } from './document';
import { createEditorState } from '../editor/state';
import { editorReducer } from '../editor/reducer';
import { getDocumentSnapshot } from '../editor/selectors';
import { createPolygonTemplate } from '../geometry/polygon';

function mixedDocument() {
   const polygon = createPolygon(
      9,
      { width: 800, height: 600 },
      createPolygonTemplate(5),
      'Многоугольник',
   );

   if (!polygon.ok) {
      throw new Error(polygon.error);
   }

   return {
      ...createEmptyDocument(),
      elements: [createRectangle(2, { width: 800, height: 600 }), polygon.value],
   };
}

describe('Граница предметного документа', () => {
   it('создаёт независимую копию обеих форм, без состояния интерфейса', () => {
      const input = mixedDocument();
      const prepared = prepareDocument({
         ...input,
         selectedElementId: 9,
         zoomFactor: 1.5,
      });

      if (!prepared.ok) {
         throw new Error(prepared.error);
      }

      expect(prepared.value).toEqual(input);
      expect(prepared.value).not.toBe(input);
      expect(prepared.value.elements[1]?.shape).not.toBe(input.elements[1]?.shape);
      const snapshot = getDocumentSnapshot(createEditorState(prepared.value));
      expect(snapshot).toEqual(input);
      expect(snapshot.elements).not.toBe(prepared.value.elements);

      if (
         snapshot.elements[1]?.shape.kind === 'polygon' &&
         input.elements[1]?.shape.kind === 'polygon'
      ) {
         expect(snapshot.elements[1].shape.vertices[0]).not.toBe(
            input.elements[1].shape.vertices[0],
         );
      }
   });

   it.each([
      null,
      [],
      {},
      { schemaVersion: 99, units: 'mm' },
      { schemaVersion: 1, units: 'mm', board: null, elements: [] },
      {
         schemaVersion: 1,
         units: 'mm',
         board: { width: 800, height: 600 },
         elements: [null],
      },
      {
         schemaVersion: 1,
         units: 'mm',
         board: { width: 800, height: 600 },
         elements: Array(1),
      },
   ])('отклоняет неизвестные структуры без исключения %#', (input) => {
      expect(prepareDocument(input).ok).toBe(false);
   });

   it('проверяет неизвестный тип фигуры, повторы ID, геометрию и границы', () => {
      const original = mixedDocument();
      const first = original.elements[0]!;
      const replaceFirst = (value: unknown) => ({
         ...original,
         elements: [value, original.elements[1]],
      });
      const invalid = [
         replaceFirst({ ...first, shape: { kind: 'circle', radius: 10 } }),
         { ...original, elements: [first, first] },
         replaceFirst({ ...first, pose: { center: { x: 1, y: 1 }, angleDeg: 0 } }),
         replaceFirst({ ...first, shape: { kind: 'rectangle', width: NaN, height: 20 } }),
         replaceFirst({ ...first, shape: { kind: 'polygon', vertices: Array(3) } }),
         replaceFirst({
            ...first,
            shape: {
               kind: 'polygon',
               vertices: [
                  { x: 0, y: 0 },
                  { x: 10, y: 0 },
                  { x: 5, y: 0 },
               ],
            },
         }),
         { ...original, board: { width: Infinity, height: 600 } },
      ];

      for (const input of invalid) expect(prepareDocument(input).ok).toBe(false);
   });

   it('валидная замена сбрасывает временные данные и восстанавливает следующий ID', () => {
      let state = createEditorState(mixedDocument());
      state = editorReducer(state, { type: 'elementSelected', id: 2 });
      state = editorReducer(state, { type: 'zoomChanged', factor: 1.5 });
      state = editorReducer(state, {
         type: 'pointerStarted',
         sample: { pointerId: 1, point: { x: 450, y: 300 }, scale: 1 },
      });
      const replaced = editorReducer(state, {
         type: 'documentReplaced',
         document: mixedDocument(),
      });
      expect(replaced.selectedElementId).toBeNull();
      expect(replaced.interaction.kind).toBe('idle');
      expect(replaced.zoomFactor).toBe(1);
      expect(replaced.nextElementId).toBe(10);
      expect(replaced.revision).toBe(0);
   });

   it('ошибка замены не очищает текущую компоновку', () => {
      const state = createEditorState(mixedDocument());
      const replaced = editorReducer(state, {
         type: 'documentReplaced',
         document: { broken: true },
      });
      expect(replaced.document).toBe(state.document);
      expect(replaced.error).toBeTruthy();
   });

   it('снимок не включает незавершённое перемещение', () => {
      const initial = createEditorState(mixedDocument());
      let state = editorReducer(initial, {
         type: 'pointerStarted',
         sample: { pointerId: 1, point: { x: 450, y: 300 }, scale: 1 },
      });
      state = editorReducer(state, {
         type: 'pointerMoved',
         sample: { pointerId: 1, point: { x: 550, y: 350 } },
      });
      expect(state.interaction.kind).toBe('move');
      expect(getDocumentSnapshot(state)).toEqual(initial.document);
   });
});
