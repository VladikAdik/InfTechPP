import type { EditorState } from './state';
import { copyDocument } from '../domain/document';

export function getSelectedElement(state: EditorState) {
   if (state.interaction.kind !== 'idle') {
      return state.interaction.preview;
   }

   return (
      state.document.elements.find((element) => element.id === state.selectedElementId) ??
      null
   );
}

// Будущий файловый модуль получает принятую модель, а не текущую картинку жеста.
export function getDocumentSnapshot(state: EditorState) {
   return copyDocument(state.document);
}

// Предпросмотр виден на поле и в свойствах, но пока не записан в документ.
export function getDisplayedDocument(state: EditorState) {
   const interaction = state.interaction;

   if (interaction.kind === 'idle') {
      return state.document;
   }

   return {
      ...state.document,
      elements: state.document.elements.map((element) =>
         element.id === interaction.original.id ? interaction.preview : element,
      ),
   };
}
