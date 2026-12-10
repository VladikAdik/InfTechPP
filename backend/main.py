import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from ZODB import DB
from ZODB.POSException import ConflictError

from .layout import TRIM_WHITESPACE, Layout, validate_layout, validate_name
from .storage import StoredPanel, prepare_layouts


@asynccontextmanager
async def lifespan(app):
    # FileStorage открывается один раз на процесс сервера и закрывается при остановке.
    default_path = Path(__file__).parent / "data" / "layout.fs"
    path = Path(os.environ.get("LAYOUT_DB_PATH", default_path))
    path.parent.mkdir(parents=True, exist_ok=True)
    database = DB(str(path))
    try:
        prepare_layouts(database)
        app.state.database = database
        yield
    finally:
        database.close()


app = FastAPI(title="Редактор плоской компоновки", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def invalid_request(_request, _error):
    return JSONResponse(status_code=422, content={"detail": "Некорректные данные компоновки"})


def layout_name(name: str) -> str:
    try:
        return validate_name(name.strip(TRIM_WHITESPACE))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/layouts", response_model=list[str])
def list_layouts(request: Request):
    with request.app.state.database.transaction() as connection:
        return sorted(connection.root()["layouts"])


@app.put("/api/layout", status_code=204)
def save_layout(layout: Layout, request: Request, name: str, overwrite: bool = False):
    name = layout_name(name)
    try:
        validate_layout(layout)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    # Проверка имени и запись панели с деталями выполняются в одной транзакции.
    try:
        with request.app.state.database.transaction() as connection:
            layouts = connection.root()["layouts"]
            if name in layouts and not overwrite:
                raise HTTPException(
                    status_code=409, detail="Компоновка с таким названием уже есть"
                )
            layouts[name] = StoredPanel(layout.model_dump())
    except ConflictError as error:
        raise HTTPException(
            status_code=503, detail="База занята другой записью. Повторите сохранение."
        ) from error

    return Response(status_code=204)


@app.get("/api/layout", response_model=Layout)
def read_layout(request: Request, name: str):
    name = layout_name(name)
    with request.app.state.database.transaction() as connection:
        panel = connection.root()["layouts"].get(name)
        if panel is None:
            raise HTTPException(status_code=404, detail="Компоновка с таким названием не найдена")

        # Собираем JSON до закрытия соединения, пока ссылки на детали доступны.
        content = json.dumps(panel.to_dict(), ensure_ascii=True, allow_nan=False)

    return Response(content, media_type="application/json", headers={"Cache-Control": "no-store"})
