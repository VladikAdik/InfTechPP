import { describe, expect, it } from 'vitest';
import type { ElementDraft } from './types';
import { createElement } from './defaults';
import { createPolygonTemplate } from '../geometry/polygon';
import { getShapeSize } from '../geometry/shapes';
import { createEditorState } from '../editor/state';
import { editorReducer } from '../editor/reducer';

const draft: ElementDraft = {
   name: 'Новая деталь',
   shape: { kind: 'rectangle', width: 120, height: 80 },
   pose: { center: { x: 200, y: 150 }, angleDeg: -90 },
};

describe('Общее создание детали', () => {
   it('применяет все параметры прямоугольника одной операцией', () => {
      const state = editorReducer(createEditorState(), { type: 'elementAdded', draft });
      const element = state.document.elements[0]!;
      expect(element.pose).toEqual({ center: { x: 200, y: 150 }, angleDeg: 270 });
      expect(getShapeSize(element.shape)).toEqual({ width: 120, height: 80 });
      expect(state.nextElementId).toBe(2);
      expect(state.selectedElementId).toBe(1);
      expect(state.revision).toBe(1);
   });

   it('принимает многоугольник с заданным положением и углом', () => {
      const result = createElement(
         7,
         { width: 800, height: 600 },
         {
            ...draft,
            shape: { kind: 'polygon', vertices: createPolygonTemplate(5) },
         },
      );
      expect(result.ok).toBe(true);

      if (!result.ok) {
         throw new Error(result.error);
      }

      expect(result.value.id).toBe(7);
      expect(result.value.shape.kind).toBe('polygon');
      expect(result.value.pose.angleDeg).toBe(270);
   });

   it('отклоняет недопустимый размер и положение, не расходуя ID', () => {
      const original = createEditorState();
      const rejected = editorReducer(original, {
         type: 'elementAdded',
         draft: { ...draft, pose: { center: { x: 1, y: 1 }, angleDeg: 0 } },
      });
      expect(rejected.document).toBe(original.document);
      expect(rejected.nextElementId).toBe(1);
      expect(rejected.error).toBeTruthy();
      expect(
         createElement(1, original.document.board, {
            ...draft,
            shape: { kind: 'rectangle', width: 0, height: 80 },
         }).ok,
      ).toBe(false);
   });
});
