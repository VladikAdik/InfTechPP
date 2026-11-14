import { useEffect, useReducer, useState } from 'react';
import { flushSync } from 'react-dom';
import { resizeBoard, updateElement } from '../domain/operations';
import { validateBoard } from '../domain/validation';
import type { Board2D, ElementPatch, ElementDraft } from '../domain/types';
import { editorReducer } from '../editor/reducer';
import { createEditorState } from '../editor/state';
import { getDisplayedDocument, getSelectedElement } from '../editor/selectors';
import { Toolbar } from './Toolbar';
import { ElementList } from './ElementList';
import { Properties } from './Properties';
import { Workspace } from './Workspace';
import { BoardDialog } from './dialogs/BoardDialog';
import { ElementDialog } from './dialogs/ElementDialog';
import { createElement } from '../domain/defaults';

export function Editor() {
   // Reducer хранит документ и обрабатывает действия всех частей интерфейса.
   const [state, dispatch] = useReducer(editorReducer, undefined, () =>
      createEditorState(),
   );

   const [dialog, setDialog] = useState<'new' | 'resize' | null>(null);
   const [creationOpen, setCreationOpen] = useState(false);
   const selected = getSelectedElement(state);
   const interacting = state.interaction.kind !== 'idle';
   const displayedDocument = getDisplayedDocument(state);

   useEffect(() => {
      function onKeyDown(event: KeyboardEvent) {
         const target = event.target;

         if (
            event.key !== 'Delete' ||
            dialog ||
            creationOpen ||
            interacting ||
            state.selectedElementId === null
         ) {
            return;
         }

         // В поле ввода Delete должен удалять символы, а не деталь.
         const isTextInput =
            target instanceof HTMLElement &&
            (target.closest('input, textarea, select') || target.isContentEditable);

         if (isTextInput) {
            return;
         }

         event.preventDefault();
         dispatch({ type: 'elementRemoved', id: state.selectedElementId });
      }

      window.addEventListener('keydown', onKeyDown);

      return () => window.removeEventListener('keydown', onKeyDown);
   }, [dialog, creationOpen, interacting, state.selectedElementId]);

   function addDetail(draft: ElementDraft): string | null {
      const result = createElement(state.nextElementId, state.document.board, draft);

      if (!result.ok) {
         return result.error;
      }

      dispatch({ type: 'elementAdded', draft });
      setCreationOpen(false);

      return null;
   }

   function finishFieldEditing(): boolean {
      const input = document.activeElement;

      if (!(input instanceof HTMLInputElement)) {
         return true;
      }

      // Перед жестом принимаем ввод и сразу проверяем обновлённый признак ошибки.
      flushSync(() => input.blur());

      if (input.getAttribute('aria-invalid') === 'true') {
         input.focus();

         return false;
      }

      return true;
   }

   function changeElement(patch: ElementPatch): string | null {
      if (!selected) {
         return 'Деталь не выбрана';
      }

      // Возвращаем ошибку прямо полю; reducer повторно проверит само действие.
      const result = updateElement(state.document, selected.id, patch);

      if (!result.ok) {
         return result.error;
      }

      dispatch({ type: 'elementUpdated', id: selected.id, patch });

      return null;
   }

   function changeBoard(board: Board2D): string | null {
      const result =
         dialog === 'new' ? validateBoard(board) : resizeBoard(state.document, board);

      if (!result.ok) {
         return result.error;
      }

      if (dialog === 'new' && state.document.elements.length > 0) {
         const confirmed = window.confirm('Очистить текущую компоновку?');

         if (!confirmed) {
            return null;
         }
      }

      dispatch({
         type: dialog === 'new' ? 'documentCreated' : 'boardResized',
         board,
      });
      setDialog(null);

      return null;
   }

   return (
      <>
         <Toolbar
            board={state.document.board}
            onCreate={() => setDialog('new')}
            onResize={() => setDialog('resize')}
            disabled={interacting}
         />

         <main className="editor">
            <ElementList
               elements={state.document.elements}
               selectedId={state.selectedElementId}
               onSelect={(id) => dispatch({ type: 'elementSelected', id })}
               onAdd={() => {
                  if (finishFieldEditing()) {
                     setCreationOpen(true);
                  }
               }}
               disabled={interacting}
            />

            <Workspace
               document={displayedDocument}
               selectedId={state.selectedElementId}
               zoomFactor={state.zoomFactor}
               gridVisible={state.gridVisible}
               interacting={interacting}
               onBeforeStart={finishFieldEditing}
               onStart={(sample) => dispatch({ type: 'pointerStarted', sample })}
               onMove={(sample) => dispatch({ type: 'pointerMoved', sample })}
               onFinish={(sample) => dispatch({ type: 'pointerFinished', sample })}
               onCancel={() => dispatch({ type: 'pointerCancelled' })}
               onZoom={(factor) => dispatch({ type: 'zoomChanged', factor })}
               onToggleGrid={() => dispatch({ type: 'gridToggled' })}
            />

            <aside className="properties" aria-label="Свойства детали">
               {selected ? (
                  <Properties
                     key={selected.id}
                     element={selected}
                     onChange={changeElement}
                     disabled={interacting}
                     onDelete={() =>
                        dispatch({ type: 'elementRemoved', id: selected.id })
                     }
                  />
               ) : (
                  <>
                     <h2>Свойства</h2>
                     <p className="empty">Нет выделения</p>
                  </>
               )}
               {state.error && (
                  <p className="error" role="alert">
                     {state.error}
                  </p>
               )}
            </aside>
         </main>

         {dialog && (
            <BoardDialog
               mode={dialog}
               board={state.document.board}
               onSubmit={changeBoard}
               onClose={() => setDialog(null)}
            />
         )}
         {creationOpen && (
            <ElementDialog
               board={state.document.board}
               defaultName={`Деталь ${state.nextElementId}`}
               onSubmit={addDetail}
               onClose={() => setCreationOpen(false)}
            />
         )}
      </>
   );
}
