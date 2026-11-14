/** Все предметные координаты и размеры заданы в миллиметрах. */
export type Point2D = Readonly<{ x: number; y: number }>;

export type Board2D = Readonly<{ width: number; height: number }>;

// Форма задаётся в своей системе координат, до переноса и поворота.
export type RectangleShape = Readonly<{
   kind: 'rectangle';
   width: number;
   height: number;
}>;

// Вершины идут по контуру; начало координат — центр местных габаритов.
export type ConvexPolygonShape = Readonly<{
   kind: 'polygon';
   vertices: readonly Point2D[];
}>;

export type Shape2D = RectangleShape | ConvexPolygonShape;

export type Pose2D = Readonly<{ center: Point2D; angleDeg: number }>;

export type Element2D = Readonly<{
   id: number;
   name: string;
   shape: Shape2D;
   pose: Pose2D;
}>;

// Параметры из окна создания; постоянный ID выдаёт редактор после проверки.
export type ElementDraft = Omit<Element2D, 'id'>;

// Только предметные данные; выделение и масштаб хранятся в EditorState.
export type LayoutDocument = Readonly<{
   schemaVersion: 1;
   units: 'mm';
   board: Board2D;
   elements: readonly Element2D[];
}>;

// Операция меняет только переданные параметры детали.
export type ElementPatch = Readonly<
   Partial<{
      name: string;
      width: number;
      height: number;
      centerX: number;
      centerY: number;
      angleDeg: number;
   }>
>;

export type Result<T> =
   Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; error: string }>;
