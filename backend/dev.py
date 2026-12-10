import sys
from threading import Thread

import uvicorn


if __name__ == "__main__":
    config = uvicorn.Config("backend.main:app", host="127.0.0.1", port=int(sys.argv[1]))
    server = uvicorn.Server(config)

    def wait_for_shutdown():
        # Node закрывает этот канал при остановке. Uvicorn успевает закрыть ZODB.
        sys.stdin.read(1)
        server.should_exit = True

    Thread(target=wait_for_shutdown, daemon=True).start()
    server.run()
