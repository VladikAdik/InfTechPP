import type { Board2D } from '../domain/types';

type Props = {
   board: Board2D;
   onCreate: () => void;
   onOpen: () => void;
   onSave: () => void;
   onSaveBinary: () => void;
   onResize: () => void;
   disabled?: boolean;
};

export function Toolbar({
   board,
   onCreate,
   onOpen,
   onSave,
   onSaveBinary,
   onResize,
   disabled = false,
}: Props) {
   return (
      <header className="toolbar">
         <button onClick={onCreate} disabled={disabled}>
            Создать
         </button>
         <button onClick={onOpen} disabled={disabled}>
            Открыть
         </button>
         <button onClick={onSave} disabled={disabled}>
            Сохранить
         </button>
         <button onClick={onSaveBinary} disabled={disabled}>
            Сохранить .bin
         </button>
         <button className="board-settings" onClick={onResize} disabled={disabled}>
            Панель {board.width.toLocaleString('ru-RU')} ×{' '}
            {board.height.toLocaleString('ru-RU')} мм
         </button>
      </header>
   );
}
