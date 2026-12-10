import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '../domain/defaults';
import { createTestDocument } from '../test/fixtures';
import { addElement, resizeBoard, updateElement } from '../domain/operations';
import { editorReducer } from './reducer';
import { createEditorState } from './state';
import { parseDecimal } from './input';

describe('Операции над документом', () => {
   it('отклоняет изменение целиком и не портит исходный документ', () => {
      const document = createTestDocument();
      const snapshot = structuredClone(document);
      const result = updateElement(document, 2, {
         name: 'Новое имя',
         width: 5000,
      });
      expect(result.ok).toBe(false);
      expect(document).toEqual(snapshot);
   });

   it('изменяет только указанные параметры, сохраняя точные координаты', () => {
      const document = createTestDocument();
      const positioned = updateElement(document, 2, { centerX: 440.123456 });

      if (!positioned.ok) {
         throw new Error(positioned.error);
      }

      const renamed = updateElement(positioned.value, 2, {
         name: 'Новое имя',
         angleDeg: -90,
      });

      if (!renamed.ok) {
         throw new Error(renamed.error);
      }

      const element = renamed.value.elements.find((element) => element.id === 2)!;
      expect(element.pose.center.x).toBe(440.123456);
      expect(element.pose.angleDeg).toBe(270);
      expect(element.shape).toEqual(document.elements[1]!.shape);
   });

   it('не принимает панель, в которую не помещаются детали', () => {
      const document = createTestDocument();
      expect(resizeBoard(document, { width: 100, height: 100 }).ok).toBe(false);
      expect(document.board).toEqual({ width: 800, height: 600 });
   });

   it('не принимает дублирующийся ID', () => {
      const document = createTestDocument();
      expect(addElement(document, document.elements[0]!).ok).toBe(false);
   });
});

describe('Состояние редактора', () => {
   it('при запуске создаёт пустую панель без выделения', () => {
      const initial = createEditorState();
      expect(initial.document.board).toEqual({ width: 800, height: 600 });
      expect(initial.document.elements).toEqual([]);
      expect(initial.selectedElementId).toBeNull();
      expect(initial.nextElementId).toBe(1);
   });

   it('выделение, сетка и масштаб не меняют документ и его ревизию', () => {
      const initial = createEditorState(createTestDocument());
      let next = editorReducer(initial, { type: 'elementSelected', id: 1 });
      next = editorReducer(next, { type: 'zoomChanged', factor: 1.25 });
      next = editorReducer(next, { type: 'gridToggled' });
      expect(next.document).toBe(initial.document);
      expect(next.revision).toBe(0);
      expect(next.selectedElementId).toBe(1);
   });

   it('повторное применение того же значения не создаёт новую ревизию', () => {
      const initial = createEditorState(createTestDocument());
      const changed = editorReducer(initial, {
         type: 'elementUpdated',
         id: 2,
         patch: { width: 220 },
      });
      const repeated = editorReducer(changed, {
         type: 'elementUpdated',
         id: 2,
         patch: { width: 220 },
      });
      expect(changed.revision).toBe(1);
      expect(repeated.revision).toBe(1);
      expect(repeated.document).toBe(changed.document);
   });

   it('применяет всю расстановку одной ревизией или сохраняет исходные позиции', () => {
      const initial = createEditorState(createTestDocument());
      const selected = editorReducer(initial, { type: 'elementSelected', id: 2 });
      const rejected = editorReducer(selected, { type: 'layoutArranged', gap: 1000 });
      const arranged = editorReducer(rejected, { type: 'layoutArranged', gap: 10 });
      const repeated = editorReducer(arranged, { type: 'layoutArranged', gap: 10 });

      expect(rejected.error).toContain('Детали не помещаются');
      expect(rejected.document).toBe(initial.document);
      expect(rejected.revision).toBe(0);
      expect(arranged.document).not.toBe(initial.document);
      expect(arranged.revision).toBe(1);
      expect(arranged.selectedElementId).toBe(2);
      expect(arranged.error).toBeNull();
      expect(repeated.document).toBe(arranged.document);
      expect(repeated.revision).toBe(1);
   });

   it('не переиспользует ID после удаления в текущем сеансе', () => {
      let state = createEditorState(createTestDocument());
      state = editorReducer(state, { type: 'elementAdded' });
      expect(state.selectedElementId).toBe(4);
      state = editorReducer(state, { type: 'elementRemoved', id: 4 });
      state = editorReducer(state, { type: 'elementAdded' });
      expect(state.selectedElementId).toBe(5);
      expect(state.document.elements.map((element) => element.id)).toEqual([1, 2, 3, 5]);
   });

   it('не расходует ID и не меняет данные при неудачном добавлении', () => {
      const state = createEditorState(createEmptyDocument({ width: 20, height: 20 }));
      const next = editorReducer(state, { type: 'elementAdded' });
      expect(next.document).toBe(state.document);
      expect(next.nextElementId).toBe(1);
      expect(next.error).toBeTruthy();
   });
});

describe('Числовой ввод', () => {
   it.each(['12,5', '12.5'])('принимает десятичное значение %s', (text) => {
      expect(parseDecimal(text)).toEqual({ ok: true, value: 12.5 });
   });
   it.each(['', ' ', '-', 'Infinity', '1,2,3', 'NaN'])(
      'отклоняет незавершённое или неверное значение %s',
      (text) => {
         expect(parseDecimal(text).ok).toBe(false);
      },
   );
});
