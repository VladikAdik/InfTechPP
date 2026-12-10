import { arrangeInRows } from '../domain/arrangement';
import { createEmptyDocument, createElement, createRectangle } from '../domain/defaults';
import { prepareDocument } from '../domain/document';
import {
   addElement,
   removeElement,
   resizeBoard,
   updateElement,
} from '../domain/operations';
import { validateBoard } from '../domain/validation';
import type {
   Board2D,
   ElementPatch,
   Result,
   LayoutDocument,
   ElementDraft,
} from '../domain/types';
import { beginInteraction, previewInteraction } from './interaction';
import type { PointerPosition, PointerStart } from './interaction';
import { createEditorState } from './state';
import type { EditorState } from './state';

export type EditorAction =
   | { type: 'elementSelected'; id: number | null }
   | { type: 'elementAdded'; draft?: ElementDraft }
   | { type: 'elementUpdated'; id: number; patch: ElementPatch }
   | { type: 'elementRemoved'; id: number }
   | { type: 'layoutArranged'; gap: number }
   | { type: 'boardResized'; board: Board2D }
   | { type: 'documentCreated'; board: Board2D }
   | { type: 'documentReplaced'; document: unknown }
   | { type: 'zoomChanged'; factor: number }
   | { type: 'gridToggled' }
   | { type: 'pointerStarted'; sample: PointerStart }
   | { type: 'pointerMoved'; sample: PointerPosition }
   | { type: 'pointerFinished'; sample: PointerPosition }
   | { type: 'pointerCancelled' };

// Ревизия меняется только при принятии нового документа.
function commitDocument(state: EditorState, result: Result<LayoutDocument>): EditorState {
   if (!result.ok) {
      return { ...state, error: result.error };
   }

   const hasChanges = result.value !== state.document;

   return {
      ...state,
      document: result.value,
      error: null,
      revision: hasChanges ? state.revision + 1 : state.revision,
   };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
   // Пока жест не завершён, другие команды не меняют его исходные данные.
   if (
      state.interaction.kind !== 'idle' &&
      ![
         'pointerMoved',
         'pointerFinished',
         'pointerCancelled',
         'documentReplaced',
      ].includes(action.type)
   ) {
      return state;
   }

   switch (action.type) {
      case 'documentReplaced': {
         const result = prepareDocument(action.document);

         if (!result.ok) {
            return { ...state, error: result.error };
         }

         // Замена атомарна: старый документ остаётся до окончания всех проверок.
         return createEditorState(result.value);
      }

      case 'pointerStarted':
         return beginInteraction(state, action.sample);

      case 'pointerMoved':
         return previewInteraction(state, action.sample);

      case 'pointerCancelled':
         return { ...state, interaction: { kind: 'idle' } };

      case 'pointerFinished': {
         if (
            state.interaction.kind === 'idle' ||
            state.interaction.pointerId !== action.sample.pointerId
         ) {
            return state;
         }

         // Последняя точка берётся из pointerup, даже если pointermove не успел прийти.
         const next = previewInteraction(state, action.sample);
         const interaction = next.interaction;

         if (interaction.kind === 'idle') {
            return next;
         }

         const { center, angleDeg } = interaction.preview.pose;
         const result = updateElement(next.document, interaction.original.id, {
            centerX: center.x,
            centerY: center.y,
            angleDeg,
         });

         return { ...commitDocument(next, result), interaction: { kind: 'idle' } };
      }

      case 'elementSelected': {
         const elementExists = state.document.elements.some(
            (element) => element.id === action.id,
         );

         return {
            ...state,
            selectedElementId: elementExists ? action.id : null,
            error: null,
         };
      }

      case 'elementAdded': {
         const element = action.draft
            ? createElement(state.nextElementId, state.document.board, action.draft)
            : {
                 ok: true as const,
                 value: createRectangle(state.nextElementId, state.document.board),
              };

         if (!element.ok) {
            return { ...state, error: element.error };
         }

         const result = addElement(state.document, element.value);
         const next = commitDocument(state, result);

         if (!result.ok) {
            return next;
         }

         return {
            ...next,
            selectedElementId: element.value.id,
            nextElementId: state.nextElementId + 1,
         };
      }

      case 'elementUpdated': {
         const result = updateElement(state.document, action.id, action.patch);

         return commitDocument(state, result);
      }

      case 'elementRemoved': {
         const document = removeElement(state.document, action.id);
         const next = commitDocument(state, { ok: true, value: document });
         const removedSelection = state.selectedElementId === action.id;

         return {
            ...next,
            selectedElementId: removedSelection ? null : state.selectedElementId,
         };
      }

      case 'layoutArranged':
         return commitDocument(state, arrangeInRows(state.document, action.gap));

      case 'boardResized': {
         const result = resizeBoard(state.document, action.board);

         return commitDocument(state, result);
      }

      case 'documentCreated': {
         const result = validateBoard(action.board);

         if (!result.ok) {
            return { ...state, error: result.error };
         }

         return createEditorState(createEmptyDocument(action.board));
      }

      case 'zoomChanged': {
         if (!Number.isFinite(action.factor)) {
            return state;
         }

         const zoomFactor = Math.min(1.5, Math.max(0.5, action.factor));

         return { ...state, zoomFactor };
      }

      case 'gridToggled':
         return { ...state, gridVisible: !state.gridVisible };
   }
}
