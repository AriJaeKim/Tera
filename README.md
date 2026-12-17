# Mao Sensei

Run Start.cmd on this Windows laptop. Finish the Kaiwa welcome screen, try Train Trip, then open Free Chat or Call. Tap a word to inspect it. Saved words appear in Review. The starter quiz resets on reload. Keep the PC awake for phone use. No automatic login task is installed.

## Local installation

This checkout uses Python 3.12, Node/npm, Chrome for smoke tests and Tailscale for phone access. It pins Kaiwa and Open-LLM-VTuber as submodules. Only the VTuber model, expression map and Cubism runtime are used. Kaiwa supplies the application, tutor and learning history. The local adapter uses Open JTalk for Japanese playback, with mouth animation timed to playback rather than phoneme recognition. The optional ONNX pronunciation disambiguator is absent.

To rebuild on another Windows x64 machine, clone recursively and run the following in PowerShell from the project folder.

    git submodule update --init --recursive
    py -3.12 -m venv env
    .\env\Scripts\python -m pip install -r requirements.lock
    npm.cmd ci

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
    .\env\Scripts\python -X utf8 smoke.py

The first checks real inference, vocabulary scheduling and speech using a temporary lesson database. The second uses Chrome with a phone viewport and a temporary browser profile over the configured HTTPS route.

## Licenses

Integration code under AGPL-3.0 as in Kaiwa/LICENSE. VT/LICENSE covers the MIT code. Mao and Cubism have separate Live2D terms, including VT/LICENSE-Live2D.md and the notices in VT/frontend/libs. This is a private local installation. Check those terms before redistribution. JMdict is provided by the Electronic Dictionary Research and Development Group under its own [terms](https://www.edrdg.org/edrdg/licence.html).
