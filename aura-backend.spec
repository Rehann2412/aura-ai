# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller spec for bundling Aura AI Python backend into aura-backend.exe."""

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

datas = [
    ("backend/face_landmarker.task", "."),
    ("skills", "skills"),
]
datas += collect_data_files("mediapipe", include_py_files=False)
datas += collect_data_files("faster_whisper", include_py_files=False)

hiddenimports = [
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
    "engineio.async_drivers.asgi",
    "socketio",
    "aiohttp",
    "edge_tts",
    "pypdf",
    "pymupdf",
    "docx",
    "mss",
    "PIL",
    "kasa",
    "zeroconf",
    "local_llm_agent",
    "local_voice_agent",
    "document_parser",
    "skills_manager",
    "memory_manager",
    "web_search",
    "system_monitor",
    "project_manager",
    "printer_agent",
    "cad_agent",
    "web_agent",
    "kasa_agent",
    "authenticator",
    "aura_core",
    "tools",
]
hiddenimports += collect_submodules("engineio")
hiddenimports += collect_submodules("socketio")

a = Analysis(
    ["backend/server.py"],
    pathex=["backend"],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "pytest",
        "tkinter",
        "matplotlib",
        "torch",
        "torchvision",
        "torchaudio",
        "tensorflow",
        "tensorboard",
        "scipy",
        "pandas",
        "sklearn",
    ],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="aura-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
