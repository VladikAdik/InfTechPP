import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '../domain/defaults';
import type { Element2D, Point2D } from '../domain/types';
import { isInsideBoard } from '../geometry/bounds';
import { getWorldVertices } from '../geometry/shapes';
import { getRotationControl } from '../geometry/rotation';
import { editorReducer } from './reducer';
import { getSelectedElement } from './selectors';
import { createEditorState } from './state';
import type { EditorState } from './state';

const element: Element2D = {
   id: 1,
   name: 'Тест',
   shape: { kind: 'rectangle', width: 100, height: 60 },
   pose: { center: { x: 200, y: 150 }, angleDeg: 0 },
};

function createState(value = element) {
   return createEditorState({ ...createEmptyDocument(), elements: [value] });
}

function start(state: EditorState, point: Point2D, scale = 1) {
   return editorReducer(state, {
      type: 'pointerStarted',
      sample: { pointerId: 7, point, scale },
   });
}

function move(state: EditorState, point: Point2D, finish = false) {
   return editorReducer(state, {
      type: finish ? 'pointerFinished' : 'pointerMoved',
      sample: { pointerId: 7, point },
   });
}

describe('Выделение и перетаскивание', () => {
   it('выбирает верхний контур, а не площадь фигуры', () => {
      let state = createEditorState({
         ...createEmptyDocument(),
         elements: [element, { ...element, id: 2 }],
      });
      state = start(state, { x: 250, y: 150 });
      expect(state.selectedElementId).toBe(2);
      state = editorReducer(state, { type: 'pointerCancelled' });
      state = start(state, { x: 200, y: 150 });
      expect(state.selectedElementId).toBeNull();
      expect(state.interaction.kind).toBe('idle');
   });

   it('сохраняет точку захвата и показывает предварительную позицию отдельно от документа', () => {
      const initial = createState();
      const state = move(start(initial, { x: 250, y: 150 }), { x: 300, y: 180 });
      expect(state.document).toBe(initial.document);
      expect(state.revision).toBe(0);
      expect(getSelectedElement(state)?.pose.center).toEqual({ x: 250, y: 180 });
   });

   it('принимает финальную точку pointerup одним изменением', () => {
      let state = start(createState(), { x: 250, y: 150 });
      state = move(state, { x: 270, y: 160 });
      state = move(state, { x: 300, y: 180 }, true);
      expect(state.document.elements[0]?.pose.center).toEqual({ x: 250, y: 180 });
      expect(state.revision).toBe(1);
      expect(state.interaction.kind).toBe('idle');
   });

   it('щелчок и дрожание в пределах 3 пикселей не меняют документ', () => {
      const initial = createState();
      const state = move(start(initial, { x: 250, y: 150 }, 2), { x: 251, y: 150 }, true);
      expect(state.document).toBe(initial.document);
      expect(state.revision).toBe(0);
   });

   it.each([
      { x: -2000, y: -2000 },
      { x: 2000, y: 2000 },
   ])(
      'ограничивает повёрнутый прямоугольник границами при движении к $x, $y',
      (point) => {
         const rotated = { ...element, pose: { ...element.pose, angleDeg: 45 } };
         const firstVertex = getWorldVertices(rotated)[0]!;
         const state = move(start(createState(rotated), firstVertex), point, true);
         const result = state.document.elements[0]!;
         expect(isInsideBoard(result, state.document.board)).toBe(true);
         const vertices = getWorldVertices(result);

         if (point.x < 0) {
            expect(Math.min(...vertices.map((vertex) => vertex.x))).toBeCloseTo(0);
            expect(Math.min(...vertices.map((vertex) => vertex.y))).toBeCloseTo(0);
         } else {
            expect(Math.max(...vertices.map((vertex) => vertex.x))).toBeCloseTo(800);
            expect(Math.max(...vertices.map((vertex) => vertex.y))).toBeCloseTo(600);
         }
      },
   );

   it('отмена сохраняет исходное положение без изменения ревизии', () => {
      const initial = createState();
      let state = move(start(initial, { x: 250, y: 150 }), { x: 320, y: 220 });
      state = editorReducer(state, { type: 'pointerCancelled' });
      expect(state.document).toBe(initial.document);
      expect(getSelectedElement(state)?.pose.center).toEqual(element.pose.center);
      expect(state.revision).toBe(0);
   });

   it('игнорирует другой указатель и команды изменения данных во время жеста', () => {
      const state = start(createState(), { x: 250, y: 150 });
      expect(
         editorReducer(state, {
            type: 'pointerFinished',
            sample: { pointerId: 8, point: { x: 400, y: 300 } },
         }),
      ).toBe(state);
      expect(editorReducer(state, { type: 'elementRemoved', id: 1 })).toBe(state);
      expect(
         editorReducer(state, { type: 'elementUpdated', id: 1, patch: { angleDeg: 90 } }),
      ).toBe(state);
   });
});

describe('Вращение мышью', () => {
   it('поворачивает за отдельный маркер вокруг центра и допускает отмену', () => {
      const initial = editorReducer(createState(), { type: 'elementSelected', id: 1 });
      const handle = getRotationControl(element, 1).handle;
      let state = start(initial, handle);
      expect(state.interaction.kind).toBe('rotate');
      state = move(state, { x: 254, y: 150 });
      expect(getSelectedElement(state)?.pose.angleDeg).toBeCloseTo(90);
      expect(getSelectedElement(state)?.pose.center).toEqual(element.pose.center);
      expect(state.document).toBe(initial.document);
      const cancelled = editorReducer(state, { type: 'pointerCancelled' });
      expect(cancelled.document).toBe(initial.document);
      state = move(state, { x: 254, y: 150 }, true);
      expect(state.document.elements[0]?.pose.angleDeg).toBeCloseTo(90);
      expect(state.revision).toBe(1);
   });

   it('сохраняет последний допустимый угол при выходе за границу', () => {
      const nearEdge = { ...element, pose: { center: { x: 200, y: 30 }, angleDeg: 0 } };
      let state = editorReducer(createState(nearEdge), {
         type: 'elementSelected',
         id: 1,
      });
      state = start(state, getRotationControl(nearEdge, 1).handle);
      state = move(state, { x: 254, y: 30 }, true);
      expect(state.document.elements[0]?.pose.angleDeg).toBe(0);
      expect(state.revision).toBe(0);
   });
});
