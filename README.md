# Tera

Tera is a local Japanese tutor with Mao as the animated teacher. Run Start.cmd on the configured Windows laptop and finish the welcome screen. Keep the host awake while using it from a phone. No automatic login task is installed.

## Mountain trail

Practice twelve words across Station, Market and Summit. Listen at full or reduced speed, say the word or the example sentence, or select a reading. Only an explicit microphone action starts recording. Whisper checks the transcript locally. A match checks recognition, not pronunciation quality. Use **Save for review** to add a word to Kaiwa’s spaced repetition queue or **Roleplay with Mao** to practice it in context.

Each distinct word earns 10 XP once per host calendar day. Clear a stop for a one-time 20 XP bonus and unlock the next stop. Every 60 XP advances the tree. The daily goal is three words. Your trail streak counts days with a correct answer. Progress lives in the mao_steps table of the same SQLite database as Kaiwa. Phones and desktops refresh on return and every 20 seconds while Home is visible.

## Voice and model choices

Settings offers five VOICEVOX voices, speed, expression and a preview button. Credits are VOICEVOX:春日部つむぎ, VOICEVOX:四国めたん, VOICEVOX:ずんだもん, VOICEVOX:雨晴はう and VOICEVOX:冥鳴ひまり. Check the [VOICEVOX terms](https://voicevox.hiroshiba.jp/term/) and speaker terms before sharing audio. An in-memory cache holds up to 48 neural utterances. Open JTalk handles fallback synthesis. The avatar uses audio amplitude for mouth movement. Live calls are turn-based. Tap Mao to interrupt playback.

Ollama is the default. An optional Colibri adapter expects a separately managed loopback server exposing /v1/models and /v1/chat/completions. Set TERA_COLIBRI_PORT (default 8000) and TERA_COLIBRI_MODEL (default colibri) before launch, then choose Local (Colibri) in Settings. If unavailable, choose Local (Ollama). Tera does not install or launch Colibri. The adapter was exercised against Ollama's compatible API. Native Colibri performance is unverified.

## Local installation

This checkout uses Python 3.12, Node/npm, Chrome for smoke tests and Tailscale for phone access. It pins Kaiwa and Open-LLM-VTuber as submodules. Only the VTuber model, expression map and Cubism runtime are used. Kaiwa supplies the application, tutor and learning history. The optional ONNX pronunciation disambiguator is absent.

To rebuild on another Windows x64 machine, clone recursively and run the following in PowerShell from the project folder.

    git submodule update --init --recursive
    py -3.12 -m venv env
    .\env\Scripts\python -m pip install -r requirements.lock
    npm.cmd ci

For neural voices, extract [VOICEVOX Engine 0.26.2 Windows CPU](https://github.com/VOICEVOX/voicevox_engine/releases/tag/0.26.2) into runtime so that runtime/windows-cpu/run.exe exists. The launcher starts it on 127.0.0.1 port 50139 with the mutable API disabled.

Extract the [Ollama Windows amd64 archive](https://github.com/ollama/ollama/releases/tag/v0.40.23) to runtime and [whisper-bin-x64.zip](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.8.2) to runtime so Release/whisper-cli.exe is present. Place [ggml-small.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin) and extracted [JMdict English JSON](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261215195728) in Kaiwa/models. Then run

    .\env\Scripts\python launch.py
    $env:OLLAMA_HOST = '127.0.0.1:11439'
    .\runtime\ollama.exe pull qwen2.5:1.5b
    .\runtime\ollama.exe pull qwen3:4b-instruct-2507-q4_K_M
    Push-Location Kaiwa
    ..\env\Scripts\python -X utf8 -c "from server import dictionary; dictionary.build_if_needed()"
    Pop-Location

The smaller model is the default. The first response after a cold start can take a minute. AI output may be inaccurate. Check readings in the dictionary. Study data is in Kaiwa/data, outside Git. Start.cmd starts hidden local processes and opens the site. Restart with it after reboot. Launch does not install a Windows service.

## Phone and verification

The local URL is http://127.0.0.1:8765. Tailscale Serve on 8445 is already configured here. On another machine with this port free, run tailscale serve --bg --https=8445 http://127.0.0.1:8765 before using the phone QR in Settings. Sign into Tailscale on both devices as the same user. Use tailscale serve --https=8445 off to disable this route. The adapter checks the Tailscale login for remote requests. Keep both local services loopback-only and do not enable Funnel. Local users of this computer can access the app.

    .\env\Scripts\python -X utf8 lesson_test.py
    .\env\Scripts\python -X utf8 journey_test.py
    .\env\Scripts\python -X utf8 smoke.py

The first checks real inference, vocabulary scheduling and speech using a temporary lesson database. The second tests quest rewards and concurrent writes. The third uses Chrome with a phone viewport and simulated microphone over the configured HTTPS route. Test progress is isolated from learner XP.

## Licenses

Integration code under AGPL-3.0 as in Kaiwa/LICENSE. VT/LICENSE covers the MIT code. Mao and Cubism have separate Live2D terms, including VT/LICENSE-Live2D.md and the notices in VT/frontend/libs. This is a private local installation. Check those terms before redistribution. JMdict is provided by the Electronic Dictionary Research and Development Group under its own [terms](https://www.edrdg.org/edrdg/licence.html).
