import type { Board2D } from '../domain/types';

type Props = {
   board: Board2D;
   onCreate: () => void;
   onResize: () => void;
   disabled?: boolean;
};

export function Toolbar({ board, onCreate, onResize, disabled = false }: Props) {
   return (
      <header className="toolbar">
         <button onClick={onCreate} disabled={disabled}>
            Создать
         </button>
         <button className="board-settings" onClick={onResize} disabled={disabled}>
            Панель {board.width.toLocaleString('ru-RU')} ×{' '}
            {board.height.toLocaleString('ru-RU')} мм
         </button>
      </header>
   );
}
