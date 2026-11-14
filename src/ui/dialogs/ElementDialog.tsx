import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { FormEvent, InputHTMLAttributes } from 'react';
import type { Board2D, ElementDraft, Point2D } from '../../domain/types';
import { parseDecimal } from '../../editor/input';
import { createPolygonTemplate } from '../../geometry/polygon';
import { getLocalVertices, getShapeSize, resizeShape } from '../../geometry/shapes';
import { PolygonSketch } from './PolygonSketch';
import { NumericInput } from '../NumericInput';

type Props = {
   board: Board2D;
   defaultName: string;
   onSubmit: (draft: ElementDraft) => string | null;
   onClose: () => void;
};

type Fields = {
   name: string;
   width: string;
   height: string;
   x: string;
   y: string;
   angle: string;
};

const displaySize = (value: number) => String(Number(value.toFixed(6)));

export function ElementDialog({ board, defaultName, onSubmit, onClose }: Props) {
   const ref = useRef<HTMLDialogElement>(null);

   // Это черновик новой детали: до подтверждения документ редактора не меняется.
   const [kind, setKind] = useState<'rectangle' | 'polygon'>('rectangle');
   const [fields, setFields] = useState<Fields>({
      name: defaultName,
      width: '100',
      height: '60',
      x: String(board.width / 2),
      y: String(board.height / 2),
      angle: '0',
   });
   const [vertices, setVertices] = useState<readonly Point2D[]>(() =>
      createPolygonTemplate(5),
   );
   const [template, setTemplate] = useState('5');
   const [editingPolygon, setEditingPolygon] = useState(false);
   const [error, setError] = useState<string | null>(null);

   useEffect(() => {
      const dialog = ref.current;
      dialog?.showModal();

      return () => dialog?.close();
   }, []);

   function changeField(field: keyof Fields, value: string) {
      setFields((current) => ({ ...current, [field]: value }));
      setError(null);
   }

   function sizedVertices(source = vertices, values = fields) {
      const width = parseDecimal(values.width);
      const height = parseDecimal(values.height);

      if (!width.ok || !height.ok || width.value <= 0 || height.value <= 0) {
         return null;
      }

      return getLocalVertices(
         resizeShape({ kind: 'polygon', vertices: source }, width.value, height.value),
      );
   }

   function applyWheel(field: Exclude<keyof Fields, 'name'>, value: string) {
      const next = { ...fields, [field]: value };

      if (field === 'width' || field === 'height') {
         const resized = sizedVertices(vertices, next);

         if (!resized) {
            setError('Укажите положительные ширину и высоту');

            return;
         }

         // Эскиз реагирует на колесо сразу, пока поле остаётся в фокусе.
         if (kind === 'polygon') {
            setVertices(resized);
         }
      }

      setFields(next);
      setError(null);
   }

   function changeKind(next: 'rectangle' | 'polygon') {
      setKind(next);
      setError(null);

      if (next === 'polygon') {
         const resized = sizedVertices();

         if (resized) {
            setVertices(resized);
         }
      }
   }

   function changeTemplate(value: string) {
      if (value === 'custom') {
         setTemplate(value);

         return;
      }

      const resized = sizedVertices(createPolygonTemplate(Number(value)));

      if (!resized) {
         setError('Укажите положительные ширину и высоту');

         return;
      }

      setVertices(resized);
      setTemplate(value);
      setError(null);
   }

   function applySize() {
      if (kind !== 'polygon') {
         return;
      }

      const resized = sizedVertices();

      if (resized) {
         setVertices(resized);
      } else {
         setError('Укажите положительные ширину и высоту');
      }
   }

   function changeVertices(points: readonly Point2D[]) {
      // После движения точки размеры берутся из новых габаритов контура.
      const size = getShapeSize({ kind: 'polygon', vertices: points });
      setVertices(points);
      setTemplate('custom');
      setFields((current) => ({
         ...current,
         width: displaySize(size.width),
         height: displaySize(size.height),
      }));
      setError(null);
   }

   function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const active = document.activeElement;

      // Завершаем точный ввод в таблице перед проверкой всего черновика.
      if (active instanceof HTMLInputElement) {
         flushSync(() => active.blur());
      }

      const invalid = event.currentTarget.querySelector<HTMLInputElement>(
         '[aria-invalid="true"]',
      );

      if (invalid) {
         const details = invalid.closest('details');

         if (details) {
            details.open = true;
         }

         invalid.focus();

         return;
      }

      const width = parseDecimal(fields.width),
         height = parseDecimal(fields.height);
      const x = parseDecimal(fields.x),
         y = parseDecimal(fields.y),
         angle = parseDecimal(fields.angle);

      if (
         !width.ok ||
         !height.ok ||
         !x.ok ||
         !y.ok ||
         !angle.ok ||
         width.value <= 0 ||
         height.value <= 0
      ) {
         setError('Проверьте размеры, координаты и угол');

         return;
      }

      const points = sizedVertices();

      if (!points) {
         return;
      }

      setError(
         onSubmit({
            name: fields.name,
            shape:
               kind === 'rectangle'
                  ? { kind: 'rectangle', width: width.value, height: height.value }
                  : { kind: 'polygon', vertices: points },
            pose: { center: { x: x.value, y: y.value }, angleDeg: angle.value },
         }),
      );
   }

   function renderField(label: string, field: keyof Fields) {
      const inputProps: InputHTMLAttributes<HTMLInputElement> = {
         value: fields[field],
         required: true,
         maxLength: field === 'name' ? 80 : undefined,
         onChange: (event) => changeField(field, event.target.value),
         onBlur: field === 'width' || field === 'height' ? applySize : undefined,
         onKeyDown: (event) => {
            if (event.key === 'Enter') {
               event.preventDefault();
               event.currentTarget.blur();
            }
         },
      };

      return (
         <label className="property-field">
            <span>{label}</span>
            {field === 'name' ? (
               <input {...inputProps} />
            ) : (
               <NumericInput
                  {...inputProps}
                  onWheelValue={(value) => applyWheel(field, value)}
               />
            )}
         </label>
      );
   }

   return (
      <dialog
         ref={ref}
         className={`element-dialog ${kind === 'polygon' ? 'has-polygon' : ''}`}
         aria-labelledby="element-dialog-title"
         onCancel={(event) => {
            event.preventDefault();
            onClose();
         }}
      >
         <form onSubmit={handleSubmit}>
            <h2 id="element-dialog-title">Добавить деталь</h2>
            <fieldset className="shape-choice" disabled={editingPolygon}>
               <legend>Форма</legend>
               {(['rectangle', 'polygon'] as const).map((value) => (
                  <label key={value}>
                     <input
                        type="radio"
                        name="shape"
                        value={value}
                        checked={kind === value}
                        onChange={() => changeKind(value)}
                     />
                     {value === 'rectangle' ? 'Прямоугольник' : 'Многоугольник'}
                  </label>
               ))}
            </fieldset>
            <div className={`creation-layout ${kind === 'polygon' ? 'with-sketch' : ''}`}>
               <fieldset
                  className="property-fields creation-properties"
                  disabled={editingPolygon}
               >
                  {renderField('Название', 'name')}
                  <div className="pair">
                     {renderField('Ширина, мм', 'width')}
                     {renderField('Высота, мм', 'height')}
                  </div>
                  <div className="pair">
                     {renderField('Центр X, мм', 'x')}
                     {renderField('Центр Y, мм', 'y')}
                  </div>
                  {renderField('Угол, °', 'angle')}
               </fieldset>
               {kind === 'polygon' && (
                  <section className="creation-contour" aria-label="Форма многоугольника">
                     <label className="property-field template-field">
                        <span>Шаблон</span>
                        <select
                           value={template}
                           disabled={editingPolygon}
                           onChange={(event) => changeTemplate(event.target.value)}
                        >
                           {[3, 4, 5, 6, 7, 8].map((count) => (
                              <option key={count} value={count}>
                                 {count} {count <= 4 ? 'вершины' : 'вершин'}
                              </option>
                           ))}
                           <option value="custom">Свой контур</option>
                        </select>
                     </label>
                     <PolygonSketch
                        vertices={vertices}
                        onChange={changeVertices}
                        onEditingChange={setEditingPolygon}
                     />
                  </section>
               )}
            </div>
            {error && (
               <p className="error" role="alert">
                  {error}
               </p>
            )}
            <div className="dialog-actions">
               <button type="button" onClick={onClose} disabled={editingPolygon}>
                  Отмена
               </button>
               <button type="submit" disabled={editingPolygon}>
                  Добавить
               </button>
            </div>
         </form>
      </dialog>
   );
}
