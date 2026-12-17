"""Optional local Colibri server. Never send provider keys to this endpoint."""
import json
import os
import re
import requests
from server import llm

PORT = int(os.getenv("TERA_COLIBRI_PORT", "8000"))
BASE = f"http://127.0.0.1:{PORT}/v1"
MODEL = os.getenv("TERA_COLIBRI_MODEL","colibri")
if not re.fullmatch(r"[a-zA-Z0-9_./:-]{1,160}",MODEL):
    raise ValueError("Invalid TERA_COLIBRI_MODEL")

def ready():
    try:
        r = requests.get(BASE+"/models", timeout=1, allow_redirects=False)
        return r.status_code == 200 and bool(r.json().get("data"))
    except (requests.RequestException, ValueError, AttributeError):
        return False

def complete(messages, temperature, limit, stream):
    payload = dict(model=MODEL, messages=messages, temperature=temperature,
                   max_tokens=limit, stream=stream)
    with requests.post(BASE+"/chat/completions", json=payload, stream=stream,
                       timeout=(3,120), allow_redirects=False) as r:
        if r.status_code != 200:
            raise RuntimeError(f"Colibri returned HTTP {r.status_code}")
        if not stream:
            yield r.json()["choices"][0]["message"]["content"]
            return
        for line in r.iter_lines(chunk_size=64):
            if not line.startswith(b"data:"):
                continue
            value = line[5:].strip()
            if value == b"[DONE]":
                break
            choices = json.loads(value).get("choices")
            if choices and (part := choices[0]["delta"].get("content")):
                yield part

def install():
    original_stream, original_json, check = llm.chat_stream, llm.chat_json, llm.not_ready_reason
    llm.PROVIDERS["colibri"] = dict(label="Local (Colibri)", needs_key=False, models=[MODEL])
    def stream(messages, cfg, temperature=.7, num_predict=200):
        if cfg["provider"]=="colibri":
            return complete(messages, temperature, num_predict, True)
        return original_stream(messages, cfg, temperature, num_predict)
    def structured(prompt, cfg, temperature=.2, num_predict=350):
        if cfg["provider"]!="colibri":
            return original_json(prompt, cfg, temperature, num_predict)
        msg = [{"role":"user","content":prompt+"\nReturn only a JSON object."}]
        return llm._parse_json(next(complete(msg,temperature,num_predict,False)))
    def unavailable(cfg):
        if cfg["provider"]=="colibri":
            return None if ready() else "Colibri offline. Start the local server or select Ollama in Settings."
        return check(cfg)
    llm.chat_stream, llm.chat_json, llm.not_ready_reason = stream, structured, unavailable
