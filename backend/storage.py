from persistent import Persistent
from persistent.list import PersistentList
from persistent.mapping import PersistentMapping


class StoredDetail(Persistent):
    def __init__(self, detail):
        self.id = detail["id"]
        self.name = detail["name"]
        self.shape = detail["shape"]
        self.pose = detail["pose"]

    def to_dict(self):
        return dict(id=self.id, name=self.name, shape=self.shape, pose=self.pose)


class StoredPanel(Persistent):
    def __init__(self, layout):
        self.width = layout["board"]["width"]
        self.height = layout["board"]["height"]
        # ZODB сохраняет сами детали и ссылки на них в порядке отрисовки.
        self.details = PersistentList([StoredDetail(detail) for detail in layout["elements"]])

    def to_dict(self):
        return {
            "schemaVersion": 1,
            "units": "mm",
            "board": {"width": self.width, "height": self.height},
            "elements": [detail.to_dict() for detail in self.details],
        }


def prepare_layouts(database):
    with database.transaction() as connection:
        root = connection.root()
        if "layouts" not in root:
            # Имена служат ключами, а значения — ссылками на сохранённые панели.
            root["layouts"] = PersistentMapping()
            if "panel" in root:
                # Переносим панель старой версии вместе с её деталями одной транзакцией.
                root["layouts"]["Предыдущая компоновка"] = root.pop("panel")
