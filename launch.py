import os, subprocess, socket, time
from pathlib import Path
root = Path(__file__).resolve().parent
os.chdir(root)
os.environ.update(OLLAMA_HOST="127.0.0.1:11439", OLLAMA_NO_CLOUD="1", PYTHONUTF8="1")
def start(port, name, args):
    args[0] = str(root / args[0])
    for attempt in range(60):
        try:
            socket.create_connection(("127.0.0.1",port),.4).close()
            return
        except OSError:
            if not attempt:
                with open(name+".log","ab") as log:
                    proc = subprocess.Popen(args, stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW,
                                            cwd=Path(args[0]).parent if name == "voicevox" else root)
            if proc.poll() is not None:
                raise RuntimeError("See "+name+".log")
            time.sleep(.5)
    raise TimeoutError(name)
start(11439,"ollama",["runtime/ollama.exe","serve"])
if Path("runtime/windows-cpu/run.exe").exists():
    try:
        start(50139,"voicevox",["runtime/windows-cpu/run.exe","--host","127.0.0.1",
                                "--port","50139","--disable_mutable_api"])
    except (OSError, RuntimeError):
        print("VOICEVOX unavailable. Using Open JTalk.")
start(8765,"studio",["env/Scripts/python.exe","-m","uvicorn","studio:app","--host","127.0.0.1","--port","8765","--no-access-log"])
print("http://127.0.0.1:8765")
