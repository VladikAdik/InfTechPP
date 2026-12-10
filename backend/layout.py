from math import cos, isfinite, pi, sin
from typing import Annotated, Literal

from pydantic import BaseModel, Field, PlainValidator


Number = Annotated[float, Field(strict=True, allow_inf_nan=False)]
Size = Annotated[Number, Field(gt=0)]
Identifier = Annotated[int, Field(strict=True, gt=0, le=2**53 - 1)]
BOARD_EPS = 1e-7
CROSS_EPS = 1e-10
# Пробельные символы, которые JavaScript убирает через trim().
TRIM_WHITESPACE = (
    "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005"
    "\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
)


def validate_name(value: object) -> str:
    # Проверяем строку напрямую, чтобы сохранить все названия из файлов редактора.
    if not isinstance(value, str) or len(value) > 80 or not value.strip(TRIM_WHITESPACE):
        raise ValueError("Название должно содержать от 1 до 80 символов")
    return value


class Point(BaseModel):
    x: Number
    y: Number


class Board(BaseModel):
    width: Size
    height: Size


class Rectangle(BaseModel):
    kind: Literal["rectangle"]
    width: Size
    height: Size


class Polygon(BaseModel):
    kind: Literal["polygon"]
    vertices: Annotated[list[Point], Field(min_length=3, max_length=64)]


class Pose(BaseModel):
    center: Point
    angleDeg: Annotated[Number, Field(ge=0, lt=360)]


class Detail(BaseModel):
    id: Identifier
    name: Annotated[str, PlainValidator(validate_name, json_schema_input_type=str)]
    shape: Annotated[Rectangle | Polygon, Field(discriminator="kind")]
    pose: Pose


class Layout(BaseModel):
    # Эти имена совпадают с полями существующего LayoutDocument в редакторе.
    schemaVersion: Annotated[int, Field(strict=True, ge=1, le=1)]
    units: Literal["mm"]
    board: Board
    elements: list[Detail]


def validate_polygon(vertices: list[tuple[float, float]]) -> None:
    min_x = min(x for x, _ in vertices)
    max_x = max(x for x, _ in vertices)
    min_y = min(y for _, y in vertices)
    max_y = max(y for _, y in vertices)
    scale = max(max_x - min_x, max_y - min_y)
    error = "Нужен выпуклый многоугольник без повторов и пересечений"

    if not isfinite(scale) or scale <= 0:
        raise ValueError(error)

    # Нормализуем координаты, чтобы допуск проверки не зависел от размеров детали.
    points = [((x - min_x) / scale, (y - min_y) / scale) for x, y in vertices]
    side = 0
    for index, (x1, y1) in enumerate(points):
        end = (index + 1) % len(points)
        x2, y2 = points[end]

        # Для выпуклого контура все остальные вершины лежат с одной стороны ребра.
        for other, (x, y) in enumerate(points):
            if other in (index, end):
                continue
            cross = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
            if abs(cross) <= CROSS_EPS or side * cross < 0:
                raise ValueError(error)
            side = 1 if cross > 0 else -1

    tolerance = scale * 1e-9
    if abs(min_x + max_x) / 2 > tolerance or abs(min_y + max_y) / 2 > tolerance:
        raise ValueError("Местные вершины должны быть расположены относительно центра габаритов")


def validate_geometry(detail: Detail, board: Board) -> None:
    shape = detail.shape
    if isinstance(shape, Rectangle):
        half_width = shape.width / 2
        half_height = shape.height / 2
        vertices = [(x, y) for x in (-half_width, half_width) for y in (-half_height, half_height)]
    else:
        vertices = [(point.x, point.y) for point in shape.vertices]
        validate_polygon(vertices)

    # Переводим вершины в координаты панели так же, как редактор: поворот, затем перенос.
    angle = ((detail.pose.angleDeg + 360) % 360) * pi / 180
    cosine = cos(angle)
    sine = sin(angle)
    center = detail.pose.center

    for x, y in vertices:
        board_x = cosine * x - sine * y + center.x
        board_y = sine * x + cosine * y + center.y
        if not (
            -BOARD_EPS <= board_x <= board.width + BOARD_EPS
            and -BOARD_EPS <= board_y <= board.height + BOARD_EPS
        ):
            raise ValueError(f"Деталь с ID {detail.id} выходит за границы панели")


def validate_layout(layout: Layout) -> None:
    ids = set()
    for detail in layout.elements:
        if detail.id in ids:
            raise ValueError("Идентификаторы деталей повторяются")
        ids.add(detail.id)
        validate_geometry(detail, layout.board)
