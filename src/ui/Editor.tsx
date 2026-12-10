import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { flushSync } from 'react-dom';
import { resizeBoard, updateElement } from '../domain/operations';
import { validateBoard } from '../domain/validation';
import type { Board2D, ElementPatch, ElementDraft, LayoutDocument } from '../domain/types';
import { editorReducer } from '../editor/reducer';
import { createEditorState } from '../editor/state';
import {
   getDisplayedDocument,
   getDocumentSnapshot,
   getSelectedElement,
} from '../editor/selectors';
import { loadBinaryFile, saveBinaryFile } from '../io/binaryFile';
import { openFromDatabase, saveToDatabase } from '../io/database';
import { loadTextFile, saveTextFile } from '../io/textFile';
import { Toolbar } from './Toolbar';
import { ElementList } from './ElementList';
import { Properties } from './Properties';
import { Workspace } from './Workspace';
import { BoardDialog } from './dialogs/BoardDialog';
import { DatabaseDialog } from './dialogs/DatabaseDialog';
import { ElementDialog } from './dialogs/ElementDialog';
import { createElement } from '../domain/defaults';

export function Editor() {
   // Reducer хранит документ и обрабатывает действия всех частей интерфейса.
   const [state, dispatch] = useReducer(editorReducer, undefined, () =>
      createEditorState(),
   );

   const [dialog, setDialog] = useState<'new' | 'resize' | null>(null);
   const [creationOpen, setCreationOpen] = useState(false);
   const [fileError, setFileError] = useState<string | null>(null);
   const [databaseDialog, setDatabaseDialog] = useState<'save' | 'open' | null>(null);
   const [databaseMessage, setDatabaseMessage] = useState<string | null>(null);
   const [storageBusy, setStorageBusy] = useState(false);
   const fileInput = useRef<HTMLInputElement>(null);
   const properties = useRef<HTMLElement>(null);
   const latestState = useRef(state);
   const selected = getSelectedElement(state);
   const interacting = state.interaction.kind !== 'idle';
   const commandsDisabled = interacting || storageBusy || databaseDialog !== null;
   const displayedDocument = getDisplayedDocument(state);

   // После завершения ввода сохранение должно получить уже обновлённый документ.
   useLayoutEffect(() => {
      latestState.current = state;
   }, [state]);

   useEffect(() => {
      function onKeyDown(event: KeyboardEvent) {
         const target = event.target;

         if (
            event.key !== 'Delete' ||
            dialog ||
            creationOpen ||
            commandsDisabled ||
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
   }, [dialog, creationOpen, commandsDisabled, state.selectedElementId]);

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

      if (input instanceof HTMLInputElement) {
         // Принимаем ввод до начала жеста, сохранения или открытия файла.
         flushSync(() => input.blur());
      }

      const invalid = properties.current?.querySelector<HTMLInputElement>(
         'input[aria-invalid="true"]',
      );

      if (invalid) {
         invalid.focus();

         return false;
      }

      return true;
   }

   function saveFile(save: (layout: LayoutDocument) => void) {
      if (!finishFieldEditing()) {
         return;
      }

      setFileError(null);

      try {
         const snapshot = getDocumentSnapshot(latestState.current);
         save(snapshot);
      } catch {
         setFileError('Не удалось сохранить файл');
      }
   }

   function openFile() {
      if (finishFieldEditing()) {
         setFileError(null);
         fileInput.current?.click();
      }
   }

   function replaceDocument(layout: LayoutDocument, source: 'файла' | 'базы'): boolean {
      const current = latestState.current;
      const hasWork = current.revision > 0 || current.document.elements.length > 0;

      if (hasWork && !window.confirm(`Заменить текущую компоновку данными из ${source}?`)) {
         return false;
      }

      dispatch({ type: 'documentReplaced', document: layout });
      return true;
   }

   async function readFile(event: ChangeEvent<HTMLInputElement>) {
      const file = event.currentTarget.files?.[0];
      // Позволяем повторно выбрать тот же файл, в том числе после ошибки.
      event.currentTarget.value = '';

      if (!file || commandsDisabled) {
         return;
      }

      setFileError(null);
      setStorageBusy(true);

      try {
         // Одна кнопка открытия для обоих форматов. Структуру проверяет сам разборщик.
         const load = file.name.toLowerCase().endsWith('.bin')
            ? loadBinaryFile
            : loadTextFile;
         const result = await load(file);

         if (!result.ok) {
            setFileError(result.error);
            return;
         }

         replaceDocument(result.value, 'файла');
      } finally {
         setStorageBusy(false);
      }
   }

   function showDatabaseDialog(action: 'save' | 'open') {
      if (commandsDisabled || !finishFieldEditing()) {
         return;
      }

      setFileError(null);
      setDatabaseMessage(null);
      setDatabaseDialog(action);
   }

   async function submitDatabaseName(name: string): Promise<string | null> {
      if (databaseDialog === 'save') {
         const snapshot = getDocumentSnapshot(latestState.current);
         let result = await saveToDatabase(name, snapshot);

         // Сервер защищает существующую запись, пока пользователь не подтвердит замену.
         if (
            !result.ok &&
            result.status === 409 &&
            window.confirm(`Заменить «${name}» в базе?`)
         ) {
            result = await saveToDatabase(name, snapshot, true);
         }

         if (!result.ok) {
            return result.error;
         }

         setDatabaseMessage(`Компоновка «${name}» сохранена в базе`);
         return null;
      }

      const result = await openFromDatabase(name);

      if (!result.ok) {
         return result.error;
      }

      if (replaceDocument(result.value, 'базы')) {
         setDatabaseMessage(`Компоновка «${name}» открыта из базы`);
      }

      return null;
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
            onOpen={openFile}
            onSave={() => saveFile(saveTextFile)}
            onSaveBinary={() => saveFile(saveBinaryFile)}
            onOpenDatabase={() => showDatabaseDialog('open')}
            onSaveDatabase={() => showDatabaseDialog('save')}
            onResize={() => setDialog('resize')}
            disabled={commandsDisabled}
         />

         <input
            ref={fileInput}
            type="file"
            accept=".txt,.bin,text/plain"
            aria-label="Открыть файл компоновки"
            hidden
            onChange={readFile}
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
               onArrange={(gap) => {
                  if (finishFieldEditing()) {
                     dispatch({ type: 'layoutArranged', gap });
                  }
               }}
               disabled={commandsDisabled}
            />

            <Workspace
               document={displayedDocument}
               selectedId={state.selectedElementId}
               zoomFactor={state.zoomFactor}
               gridVisible={state.gridVisible}
               interacting={commandsDisabled}
               onBeforeStart={() => !commandsDisabled && finishFieldEditing()}
               onStart={(sample) => dispatch({ type: 'pointerStarted', sample })}
               onMove={(sample) => dispatch({ type: 'pointerMoved', sample })}
               onFinish={(sample) => dispatch({ type: 'pointerFinished', sample })}
               onCancel={() => dispatch({ type: 'pointerCancelled' })}
               onZoom={(factor) => dispatch({ type: 'zoomChanged', factor })}
               onToggleGrid={() => dispatch({ type: 'gridToggled' })}
            />

            <aside ref={properties} className="properties" aria-label="Свойства детали">
               {selected ? (
                  <Properties
                     key={selected.id}
                     element={selected}
                     onChange={changeElement}
                     disabled={commandsDisabled}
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
               {fileError && (
                  <p className="error" role="alert">
                     {fileError}
                  </p>
               )}
               {databaseMessage && (
                  <p className="storage-status" role="status">
                     {databaseMessage}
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
         {databaseDialog && (
            <DatabaseDialog
               mode={databaseDialog}
               onSubmit={submitDatabaseName}
               onClose={() => setDatabaseDialog(null)}
            />
         )}
      </>
   );
}
