import sys
import asyncio

# Fix for asyncio subprocess support on Windows
# MUST BE SET BEFORE OTHER IMPORTS
if sys.platform == 'win32':
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

import socketio
import uvicorn
from fastapi import FastAPI
import asyncio
import threading
import sys
import os
import hmac
import json
from datetime import datetime
from pathlib import Path



# Ensure we can import aura_core
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import time
aura_core = None
from authenticator import FaceAuthenticator
from kasa_agent import KasaAgent
from system_monitor import get_system_telemetry
from local_llm_agent import capture_screen_base64, check_local_llm_health, list_open_windows, query_local_llm, stream_local_llm
from skills_manager import list_skills as list_installed_skills
from memory_manager import (
    add_memory as save_user_memory,
    clear_memories as clear_user_memories,
    delete_memory as delete_user_memory,
    handle_memory_command,
    list_memories as list_user_memories,
)
from local_voice_agent import LocalVoiceAgent
from project_manager import ProjectManager
from printer_agent import PrinterAgent
from cad_agent import CadAgent
from web_agent import WebAgent

active_local_tasks = {}
live_voice_agent = LocalVoiceAgent(model_size="base")
standalone_project_manager = ProjectManager(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
standalone_printer_agent = PrinterAgent()
standalone_cad_agent = None
standalone_web_agent = None


def _get_project_manager():
    return audio_loop.project_manager if (audio_loop and audio_loop.project_manager) else standalone_project_manager


def _get_printer_agent():
    return audio_loop.printer_agent if (audio_loop and audio_loop.printer_agent) else standalone_printer_agent


def _get_cad_agent():
    global standalone_cad_agent
    if audio_loop and audio_loop.cad_agent:
        return audio_loop.cad_agent
    if standalone_cad_agent is None:
        loop = asyncio.get_event_loop()

        def on_thought(txt):
            asyncio.run_coroutine_threadsafe(sio.emit('cad_thought', {'text': txt}), loop)

        def on_status(st):
            asyncio.run_coroutine_threadsafe(sio.emit('cad_status', st), loop)

        use_local = bool(SETTINGS.get("local_llm", {}).get("enabled", True))
        standalone_cad_agent = CadAgent(on_thought=on_thought, on_status=on_status, use_local=use_local)
    return standalone_cad_agent


def _get_web_agent():
    global standalone_web_agent
    if audio_loop and audio_loop.web_agent:
        return audio_loop.web_agent
    if standalone_web_agent is None:
        use_local = bool(SETTINGS.get("local_llm", {}).get("enabled", True))
        standalone_web_agent = WebAgent(use_local=use_local)
    return standalone_web_agent

SERVER_START_TIME = time.time()

# Per-launch auth token supplied by Electron main process
AURA_AUTH_TOKEN = os.environ.get("AURA_AUTH_TOKEN", "").strip()

# Create a Socket.IO server
# Restrict Socket.IO CORS to local dev server and Electron file:// ('null') origin
ALLOWED_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "null",
]
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins=ALLOWED_CORS_ORIGINS)
app = FastAPI()
app_socketio = socketio.ASGIApp(sio, app)

import signal

# --- SHUTDOWN HANDLER ---
def signal_handler(sig, frame):
    print(f"\n[SERVER] Caught signal {sig}. Exiting gracefully...")
    # Clean up audio loop
    if audio_loop:
        try:
            print("[SERVER] Stopping Audio Loop...")
            audio_loop.stop() 
        except Exception:
            pass
    # Force kill
    print("[SERVER] Force exiting...")
    os._exit(0)

signal.signal(signal.SIGINT, signal_handler)
signal.signal(signal.SIGTERM, signal_handler)

# Global state
audio_loop = None
loop_task = None
authenticator = None
kasa_agent = KasaAgent()
SETTINGS_FILE = "settings.json"

DEFAULT_SETTINGS = {
    "face_auth_enabled": False, # Default OFF as requested
    "tool_permissions": {
        "generate_cad": True,
        "run_web_agent": True,
        "write_file": True,
        "read_directory": True,
        "read_file": True,
        "create_project": True,
        "switch_project": True,
        "list_projects": True
    },
    "printers": [], # List of {host, port, name, type}
    "kasa_devices": [], # List of {ip, alias, model}
    "camera_flipped": False, # Invert cursor horizontal direction
    "local_llm": {
        "enabled": True,
        "base_url": "http://127.0.0.1:11434/v1",
        "model": "qwen2.5vl:3b"
    }
}

SETTINGS = DEFAULT_SETTINGS.copy()

def load_settings():
    global SETTINGS
    if os.path.exists(SETTINGS_FILE):
        try:
            with open(SETTINGS_FILE, 'r') as f:
                loaded = json.load(f)
                # Merge with defaults to ensure new keys exist
                # Deep merge for tool_permissions would be better but shallow merge of top keys + tool_permissions check is okay for now
                for k, v in loaded.items():
                    if k == "tool_permissions" and isinstance(v, dict):
                         SETTINGS["tool_permissions"].update(v)
                    else:
                        SETTINGS[k] = v
            print(f"Loaded settings: {SETTINGS}")
        except Exception as e:
            print(f"Error loading settings: {e}")

def save_settings():
    try:
        with open(SETTINGS_FILE, 'w') as f:
            json.dump(SETTINGS, f, indent=4)
        print("Settings saved.")
    except Exception as e:
        print(f"Error saving settings: {e}")

# Load on startup
load_settings()

authenticator = None
kasa_agent = KasaAgent(known_devices=SETTINGS.get("kasa_devices"))
# tool_permissions is now SETTINGS["tool_permissions"]

@app.on_event("startup")
async def startup_event():
    import sys
    print(f"[SERVER DEBUG] Startup Event Triggered")
    print(f"[SERVER DEBUG] Python Version: {sys.version}")
    try:
        loop = asyncio.get_running_loop()
        print(f"[SERVER DEBUG] Running Loop: {type(loop)}")
        policy = asyncio.get_event_loop_policy()
        print(f"[SERVER DEBUG] Current Policy: {type(policy)}")
    except Exception as e:
        print(f"[SERVER DEBUG] Error checking loop: {e}")

    print("[SERVER] Startup: Initializing Kasa Agent...")
    await kasa_agent.initialize()
    for p in SETTINGS.get("printers", []):
        standalone_printer_agent.add_printer_manually(
            name=p.get("name", p["host"]),
            host=p["host"],
            port=p.get("port", 80),
            printer_type=p.get("type", "moonraker"),
            camera_url=p.get("camera_url"),
        )

@app.get("/status")
async def status():
    return {"status": "running", "service": "Aura AI Backend"}

@app.get("/system-stats")
async def system_stats():
    return get_system_telemetry(SERVER_START_TIME)

@sio.event
async def connect(sid, environ, auth=None):
    if AURA_AUTH_TOKEN:
        provided = ""
        if isinstance(auth, dict):
            provided = str(auth.get("token") or "")
        if not provided or not hmac.compare_digest(provided, AURA_AUTH_TOKEN):
            print(f"[SECURITY] Rejected unauthorized Socket.IO client: {sid}")
            return False
    print(f"Client connected: {sid}")
    await sio.emit('status', {'msg': 'Connected to Aura AI Backend'}, room=sid)

    global authenticator
    
    # Callback for Auth Status
    async def on_auth_status(is_auth):
        print(f"[SERVER] Auth status change: {is_auth}")
        await sio.emit('auth_status', {'authenticated': is_auth})

    # Callback for Auth Camera Frames
    async def on_auth_frame(frame_b64):
        await sio.emit('auth_frame', {'image': frame_b64})

    # Initialize Authenticator if not already done
    if authenticator is None:
        authenticator = FaceAuthenticator(
            reference_image_path="reference.jpg",
            on_status_change=on_auth_status,
            on_frame=on_auth_frame
        )
    
    # Check if already authenticated or needs to start
    if authenticator.authenticated:
        await sio.emit('auth_status', {'authenticated': True})
    else:
        # Check Settings for Auth
        if SETTINGS.get("face_auth_enabled", False):
            await sio.emit('auth_status', {'authenticated': False})
            # Start the auth loop in background
            asyncio.create_task(authenticator.start_authentication_loop())
        else:
            # Bypass Auth
            print("Face Auth Disabled. Auto-authenticating.")
            # We don't change authenticator state to true to avoid confusion if re-enabled? 
            # Or we should just tell client it's auth'd.
            await sio.emit('auth_status', {'authenticated': True})

@sio.event
async def disconnect(sid):
    print(f"Client disconnected: {sid}")

@sio.event
async def start_audio(sid, data=None):
    await sio.emit('status', {'msg': 'Local Ollama mode active (Gemini disabled)'}, room=sid)
    return
    
    # Optional: Block if not authenticated
    # Only block if auth is ENABLED and not authenticated
    if SETTINGS.get("face_auth_enabled", False):
        if authenticator and not authenticator.authenticated:
            print("Blocked start_audio: Not authenticated.")
            await sio.emit('error', {'msg': 'Authentication Required'})
            return

    print("Starting Audio Loop...")
    
    device_index = None
    device_name = None
    if data:
        if 'device_index' in data:
            device_index = data['device_index']
        if 'device_name' in data:
            device_name = data['device_name']
            
    print(f"Using input device: Name='{device_name}', Index={device_index}")
    
    if audio_loop:
        if loop_task and (loop_task.done() or loop_task.cancelled()):
             print("Audio loop task appeared finished/cancelled. Clearing and restarting...")
             audio_loop = None
             loop_task = None
        else:
             print("Audio loop already running. Re-connecting client to session.")
             await sio.emit('status', {'msg': 'Aura Already Running'})
             return


    # Callback to send audio data to frontend
    def on_audio_data(data_bytes):
        # We need to schedule this on the event loop
        # This is high frequency, so we might want to downsample or batch if it's too much
        asyncio.create_task(sio.emit('audio_data', {'data': list(data_bytes)}))

    # Callback to send CAL data to frontend
    def on_cad_data(data):
        info = f"{len(data.get('vertices', []))} vertices" if 'vertices' in data else f"{len(data.get('data', ''))} bytes (STL)"
        print(f"Sending CAD data to frontend: {info}")
        asyncio.create_task(sio.emit('cad_data', data))

    # Callback to send Browser data to frontend
    def on_web_data(data):
        print(f"Sending Browser data to frontend: {len(data.get('log', ''))} chars logs")
        asyncio.create_task(sio.emit('browser_frame', data))
        
    # Callback to send Transcription data to frontend
    def on_transcription(data):
        # data = {"sender": "User"|"Aura", "text": "..."}
        asyncio.create_task(sio.emit('transcription', data))

    # Callback to send Confirmation Request to frontend
    def on_tool_confirmation(data):
        # data = {"id": "uuid", "tool": "tool_name", "args": {...}}
        print(f"Requesting confirmation for tool: {data.get('tool')}")
        asyncio.create_task(sio.emit('tool_confirmation_request', data))

    # Callback to send CAD status to frontend
    def on_cad_status(status):
        # status can be: 
        # - a string like "generating" (from aura_core.py handle_cad_request)
        # - a dict with {status, attempt, max_attempts, error} (from CadAgent)
        if isinstance(status, dict):
            print(f"Sending CAD Status: {status.get('status')} (attempt {status.get('attempt')}/{status.get('max_attempts')})")
            asyncio.create_task(sio.emit('cad_status', status))
        else:
            # Legacy: simple string
            print(f"Sending CAD Status: {status}")
            asyncio.create_task(sio.emit('cad_status', {'status': status}))

    # Callback to send CAD thoughts to frontend (streaming)
    def on_cad_thought(thought_text):
        asyncio.create_task(sio.emit('cad_thought', {'text': thought_text}))

    # Callback to send Project Update to frontend
    def on_project_update(project_name):
        print(f"Sending Project Update: {project_name}")
        asyncio.create_task(sio.emit('project_update', {'project': project_name}))

    # Callback to send Device Update to frontend
    def on_device_update(devices):
        # devices is a list of dicts
        print(f"Sending Kasa Device Update: {len(devices)} devices")
        asyncio.create_task(sio.emit('kasa_devices', devices))

    # Callback to send Error to frontend
    def on_error(msg):
        print(f"Sending Error to frontend: {msg}")
        asyncio.create_task(sio.emit('error', {'msg': msg}))

    # Initialize Aura Core
    try:
        print(f"Initializing AudioLoop with device_index={device_index}")
        audio_loop = aura_core.AudioLoop(
            video_mode="none", 
            on_audio_data=on_audio_data,
            on_cad_data=on_cad_data,
            on_web_data=on_web_data,
            on_transcription=on_transcription,
            on_tool_confirmation=on_tool_confirmation,
            on_cad_status=on_cad_status,
            on_cad_thought=on_cad_thought,
            on_project_update=on_project_update,
            on_device_update=on_device_update,
            on_error=on_error,

            input_device_index=device_index,
            input_device_name=device_name,
            kasa_agent=kasa_agent
        )
        print("AudioLoop initialized successfully.")

        # Apply current permissions
        audio_loop.update_permissions(SETTINGS["tool_permissions"])
        
        # Check initial mute state
        if data and data.get('muted', False):
            print("Starting with Audio Paused")
            audio_loop.set_paused(True)

        print("Creating asyncio task for AudioLoop.run()")
        loop_task = asyncio.create_task(audio_loop.run())
        
        # Add a done callback to catch silent failures in the loop
        def handle_loop_exit(task):
            try:
                task.result()
            except asyncio.CancelledError:
                print("Audio Loop Cancelled")
            except Exception as e:
                print(f"Audio Loop Crashed: {e}")
                # You could emit 'error' here if you have context
        
        loop_task.add_done_callback(handle_loop_exit)
        
        print("Emitting 'Aura Started'")
        await sio.emit('status', {'msg': 'Aura Started'})

        # Load saved printers
        saved_printers = SETTINGS.get("printers", [])
        if saved_printers and audio_loop.printer_agent:
            print(f"[SERVER] Loading {len(saved_printers)} saved printers...")
            for p in saved_printers:
                audio_loop.printer_agent.add_printer_manually(
                    name=p.get("name", p["host"]),
                    host=p["host"],
                    port=p.get("port", 80),
                    printer_type=p.get("type", "moonraker"),
                    camera_url=p.get("camera_url")
                )
        
        # Start Printer Monitor
        asyncio.create_task(monitor_printers_loop())
        
    except Exception as e:
        print(f"CRITICAL ERROR STARTING AURA: {e}")
        import traceback
        traceback.print_exc()
        await sio.emit('error', {'msg': f"Failed to start: {str(e)}"})
        audio_loop = None # Ensure we can try again


async def monitor_printers_loop():
    """Background task to query printer status periodically."""
    print("[SERVER] Starting Printer Monitor Loop")
    while audio_loop and audio_loop.printer_agent:
        try:
            agent = audio_loop.printer_agent
            if not agent.printers:
                await asyncio.sleep(5)
                continue
                
            tasks = []
            for host, printer in agent.printers.items():
                if printer.printer_type.value != "unknown":
                    tasks.append(agent.get_print_status(host))
            
            if tasks:
                results = await asyncio.gather(*tasks, return_exceptions=True)
                for res in results:
                    if isinstance(res, Exception):
                        pass # Ignore errors for now
                    elif res:
                        # res is PrintStatus object
                        await sio.emit('print_status_update', res.to_dict())
                        
        except asyncio.CancelledError:
            print("[SERVER] Printer Monitor Cancelled")
            break
        except Exception as e:
            print(f"[SERVER] Monitor Loop Error: {e}")
            
        await asyncio.sleep(2) # Update every 2 seconds for responsiveness

@sio.event
async def stop_audio(sid):
    global audio_loop
    if audio_loop:
        audio_loop.stop() 
        print("Stopping Audio Loop")
        audio_loop = None
        await sio.emit('status', {'msg': 'Aura Stopped'})

@sio.event
async def pause_audio(sid):
    global audio_loop
    if audio_loop:
        audio_loop.set_paused(True)
        print("Pausing Audio")
        await sio.emit('status', {'msg': 'Audio Paused'})

@sio.event
async def resume_audio(sid):
    global audio_loop
    if audio_loop:
        audio_loop.set_paused(False)
        print("Resuming Audio")
        await sio.emit('status', {'msg': 'Audio Resumed'})

@sio.event
async def confirm_tool(sid, data):
    # data: { "id": "...", "confirmed": True/False }
    request_id = data.get('id')
    confirmed = data.get('confirmed', False)
    
    print(f"[SERVER DEBUG] Received confirmation response for {request_id}: {confirmed}")
    
    if audio_loop:
        audio_loop.resolve_tool_confirmation(request_id, confirmed)
    else:
        print("Audio loop not active, cannot resolve confirmation.")

@sio.event
async def shutdown(sid, data=None):
    """Gracefully shutdown the server when the application closes."""
    global audio_loop, loop_task, authenticator
    
    print("[SERVER] ========================================")
    print("[SERVER] SHUTDOWN SIGNAL RECEIVED FROM FRONTEND")
    print("[SERVER] ========================================")
    
    # Stop audio loop
    if audio_loop:
        print("[SERVER] Stopping Audio Loop...")
        audio_loop.stop()
        audio_loop = None
    
    # Cancel the loop task if running
    if loop_task and not loop_task.done():
        print("[SERVER] Cancelling loop task...")
        loop_task.cancel()
        loop_task = None
    
    # Stop authenticator if running
    if authenticator:
        print("[SERVER] Stopping Authenticator...")
        authenticator.stop()
    
    print("[SERVER] Graceful shutdown complete. Terminating process...")
    
    # Force exit immediately - os._exit bypasses cleanup but ensures termination
    os._exit(0)

@sio.event
async def local_llm_status(sid, data=None):
    cfg = SETTINGS.get("local_llm", {})
    base_url = (data or {}).get("base_url") or cfg.get("base_url", "http://127.0.0.1:11434/v1")
    res = await check_local_llm_health(base_url)
    await sio.emit('local_llm_status', res, room=sid)

@sio.event
async def list_projects(sid, data=None):
    projects_dir = Path(__file__).resolve().parent.parent / "projects"
    items = []
    if projects_dir.exists():
        items = sorted([p.name for p in projects_dir.iterdir() if p.is_dir()])
    if "default" not in items:
        items.insert(0, "default")
    await sio.emit('projects_list', {"projects": items}, room=sid)

def _safe_project_path(projects_dir: Path, raw_name: str):
    """Validate a project name and ensure its resolved path stays strictly inside projects_dir."""
    name = (raw_name or "").strip()
    if not name or "/" in name or "\\" in name or ".." in name or "\x00" in name:
        return None, None
    safe_name = "".join(c for c in name if c.isalnum() or c in (" ", "-", "_")).strip()
    if not safe_name or safe_name != name:
        return None, None
    base = projects_dir.resolve()
    target = (base / safe_name).resolve()
    if target == base or not target.is_relative_to(base):
        return None, None
    return safe_name, target

@sio.event
async def switch_project(sid, data=None):
    raw_name = ((data or {}).get("name") or "default").strip()
    projects_dir = Path(__file__).resolve().parent.parent / "projects"
    name, target = _safe_project_path(projects_dir, raw_name)
    if not name or not target:
        await sio.emit('error', {'msg': "Invalid project name"}, room=sid)
        return
    target.mkdir(parents=True, exist_ok=True)
    pm = _get_project_manager()
    if pm:
        pm.switch_project(name)
    await sio.emit('project_update', {"project": name}, room=sid)
    await list_projects(sid)

@sio.event
async def create_project(sid, data=None):
    name = ((data or {}).get("name") or "").strip()
    folder_path = ((data or {}).get("folder_path") or "").strip()
    if not name and folder_path:
        name = Path(folder_path).name
    safe_name = "".join(c for c in name if c.isalnum() or c in (" ", "-", "_")).strip()
    projects_dir = Path(__file__).resolve().parent.parent / "projects"
    valid_name, target = _safe_project_path(projects_dir, safe_name)
    if not valid_name or not target:
        await sio.emit('error', {'msg': "Invalid project name"}, room=sid)
        return
    target.mkdir(parents=True, exist_ok=True)
    (target / "cad").mkdir(exist_ok=True)
    (target / "browser").mkdir(exist_ok=True)
    if folder_path:
        meta_file = target / "project.json"
        meta_file.write_text(json.dumps({"name": valid_name, "folder_path": folder_path}, indent=2), encoding="utf-8")
    pm = _get_project_manager()
    if pm:
        pm.switch_project(valid_name)
    await sio.emit('project_update', {"project": valid_name}, room=sid)
    await list_projects(sid)

@sio.event
async def rename_project(sid, data=None):
    raw_old = ((data or {}).get("old_name") or "").strip()
    raw_new = ((data or {}).get("new_name") or "").strip()
    projects_dir = Path(__file__).resolve().parent.parent / "projects"
    old_name, src = _safe_project_path(projects_dir, raw_old)
    safe_new_clean = "".join(c for c in raw_new if c.isalnum() or c in (" ", "-", "_")).strip()
    safe_new, dst = _safe_project_path(projects_dir, safe_new_clean)
    if not old_name or not src or not safe_new or not dst or old_name in {"default", "temp"} or old_name == safe_new:
        return
    if src.exists() and src.is_dir() and not dst.exists():
        src.rename(dst)
    pm = _get_project_manager()
    if pm and pm.current_project == old_name:
        pm.switch_project(safe_new)
    await sio.emit('project_update', {"project": safe_new}, room=sid)
    await list_projects(sid)

@sio.event
async def delete_project(sid, data=None):
    import shutil
    raw_name = ((data or {}).get("name") or "").strip()
    projects_dir = Path(__file__).resolve().parent.parent / "projects"
    name, target = _safe_project_path(projects_dir, raw_name)
    if not name or not target or name in {"default", "temp"}:
        await sio.emit('error', {'msg': f"Cannot delete '{raw_name or 'project'}'"}, room=sid)
        return
    if target.exists() and target.is_dir():
        shutil.rmtree(target, ignore_errors=True)
    pm = _get_project_manager()
    if pm and pm.current_project == name:
        pm.switch_project("default")
    await sio.emit('project_update', {"project": "default"}, room=sid)
    await list_projects(sid)

@sio.event
async def list_windows(sid, data=None):
    try:
        wins = [w["title"] for w in list_open_windows()]
        await sio.emit('window_list', {"windows": wins}, room=sid)
    except Exception:
        await sio.emit('window_list', {"windows": []}, room=sid)

@sio.event
async def capture_screen_preview(sid, data=None):
    try:
        window_title = (data or {}).get("window_title")
        img_b64 = capture_screen_base64(max_width=640, quality=60, window_title=window_title)
        await sio.emit('screen_preview', {"image": img_b64, "window_title": window_title}, room=sid)
    except Exception as exc:
        await sio.emit('screen_preview', {"error": str(exc)}, room=sid)

@sio.event
async def start_live_talk(sid, data=None):
    loop = asyncio.get_running_loop()

    async def on_status(state: str):
        await sio.emit('live_talk_status', {"status": state}, room=sid)

    async def on_transcript(text: str):
        await sio.emit('live_user_transcript', {"text": text}, room=sid)

    live_voice_agent.start(loop, on_transcript=on_transcript, on_status=on_status)

@sio.event
async def stop_live_talk(sid, data=None):
    live_voice_agent.stop()

@sio.event
async def set_live_talk_muted(sid, data=None):
    live_voice_agent.set_muted(bool((data or {}).get("muted", False)))

HINDI_HINT_WORDS = {
    "hai", "hain", "kya", "mera", "naam", "banaya", "kaun", "aap", "kaise",
    "madad", "karo", "nahi", "nhi", "haan", "tum", "tumhara", "tumko", "mein",
    "hun", "hoon", "kar", "sakta", "sakti", "batao", "samjhao", "achha", "theek",
}


def _pick_tts_voice(text: str, requested_voice: str | None = None) -> str:
    if any("\u0900" <= ch <= "\u097f" for ch in text):
        return "hi-IN-SwaraNeural"
    words = {w.strip(".,!?\"'()").lower() for w in text.split()}
    if len(words & HINDI_HINT_WORDS) >= 2:
        return "hi-IN-SwaraNeural"
    return requested_voice or "en-US-AvaMultilingualNeural"


def _synthesize_offline_wav(text: str) -> bytes:
    """Synthesize offline speech WAV bytes using Windows SAPI (zero extra deps)."""
    import subprocess
    import tempfile

    clean = " ".join((text or "").split())[:1200]
    if not clean or os.name != "nt":
        return b""

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            tmp_path = tmp.name
        env = os.environ.copy()
        env["AURA_TTS_TEXT"] = clean
        env["AURA_TTS_OUT"] = tmp_path
        ps_script = (
            "Add-Type -AssemblyName System.Speech; "
            "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            "$s.SetOutputToWaveFile($env:AURA_TTS_OUT); "
            "$s.Speak($env:AURA_TTS_TEXT); "
            "$s.Dispose()"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_script],
            env=env,
            capture_output=True,
            timeout=20,
        )
        if proc.returncode == 0 and os.path.exists(tmp_path):
            wav_bytes = Path(tmp_path).read_bytes()
            if len(wav_bytes) > 44:
                return wav_bytes
    except Exception:
        return b""
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
    return b""


@sio.event
async def speak_tts(sid, data=None):
    text = ((data or {}).get("text") or "").strip()
    voice = _pick_tts_voice(text, (data or {}).get("voice"))
    if not text:
        return
    import base64

    try:
        import edge_tts

        communicate = edge_tts.Communicate(text, voice, rate="+6%")
        audio_bytes = bytearray()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_bytes.extend(chunk["data"])
        if audio_bytes:
            b64 = base64.b64encode(bytes(audio_bytes)).decode("utf-8")
            await sio.emit('tts_audio', {"audio_b64": b64, "mime": "audio/mp3", "engine": "edge-tts"}, room=sid)
            return
    except Exception as exc:
        print(f"[TTS] edge-tts unavailable ({exc}); trying offline fallback...")

    wav_bytes = await asyncio.to_thread(_synthesize_offline_wav, text)
    if wav_bytes:
        b64 = base64.b64encode(wav_bytes).decode("utf-8")
        await sio.emit('tts_audio', {"audio_b64": b64, "mime": "audio/wav", "engine": "offline-sapi"}, room=sid)
        return

    await sio.emit('tts_audio', {"error": "Offline and online TTS unavailable", "fallback_text": text}, room=sid)

@sio.event
async def stop_local_llm(sid, data=None):
    task = active_local_tasks.pop(sid, None)
    if task and not task.done():
        task.cancel()
    await sio.emit('assistant_thinking', {"active": False}, room=sid)
    await sio.emit('local_stream_chunk', {"delta": "", "done": True}, room=sid)

@sio.event
async def list_skills(sid, data=None):
    await sio.emit('skills_list', {"skills": list_installed_skills()}, room=sid)

@sio.event
async def list_memories(sid, data=None):
    await sio.emit('memories_list', {"memories": list_user_memories()}, room=sid)

@sio.event
async def add_memory(sid, data):
    raw_text = (data or {}).get('text', '')
    try:
        save_user_memory(raw_text)
        await sio.emit('memories_list', {"memories": list_user_memories()}, room=sid)
    except ValueError as exc:
        await sio.emit('memories_error', {"error": str(exc)}, room=sid)

@sio.event
async def delete_memory(sid, data):
    memory_id = (data or {}).get('id', '')
    delete_user_memory(memory_id)
    await sio.emit('memories_list', {"memories": list_user_memories()}, room=sid)

@sio.event
async def clear_memories(sid, data=None):
    clear_user_memories()
    await sio.emit('memories_list', {"memories": list_user_memories()}, room=sid)

@sio.event
async def user_input(sid, data):
    text = data.get('text')
    include_screen = bool(data.get('include_screen', False))
    web_search = bool(data.get('web_search', False))
    active_skill = (data.get('active_skill') or '').strip() or None
    window_title = data.get('window_title')
    attachments = data.get('attachments') or []
    history = data.get('history') or []

    # Handle explicit local memory commands ('remember ...', 'yaad rakho ...', 'forget ...', 'bhool jao ...')
    if text and not attachments and not include_screen:
        handled, reply_msg = handle_memory_command(text)
        if handled:
            await sio.emit('memories_list', {"memories": list_user_memories()}, room=sid)
            await sio.emit('local_stream_chunk', {"delta": reply_msg, "done": False}, room=sid)
            await sio.emit('local_stream_chunk', {"delta": "", "done": True}, room=sid)
            return
    local_cfg = SETTINGS.get("local_llm", {})
    use_local = bool(data.get('use_local_llm', False) or local_cfg.get("enabled", False))
    requested_model = (data.get('model') or '').strip()
    resolved_model = requested_model if requested_model and requested_model.lower() != 'auto' else local_cfg.get("model")
    has_image_att = any(str(a.get("type", "")).startswith("image/") for a in attachments)
    if (include_screen or has_image_att) and resolved_model and "vl" not in resolved_model.lower() and "llava" not in resolved_model.lower():
        # Auto-route vision/screen prompts to a vision-capable model
        resolved_model = "qwen2.5vl:3b"
    print(f"[SERVER DEBUG] User input received: '{text}' (model={resolved_model}, use_local={use_local}, include_screen={include_screen}, web_search={web_search}, skill={active_skill}, attachments={len(attachments)})")

    if text and (use_local or attachments or not audio_loop or not getattr(audio_loop, 'session', None)):
        if not use_local and not attachments and (not audio_loop or not getattr(audio_loop, 'session', None)):
            if not include_screen:
                await sio.emit('transcription', {
                    "sender": "Aura",
                    "text": "Voice Core is in standby. Enable **Screen Watch** or **Use Local LLM** in Settings to chat locally."
                }, room=sid)
                return

        prev_task = active_local_tasks.pop(sid, None)
        if prev_task and not prev_task.done():
            prev_task.cancel()

        async def _run_stream():
            await sio.emit('assistant_thinking', {"active": True, "include_screen": include_screen}, room=sid)
            try:
                async for delta in stream_local_llm(
                    text,
                    base_url=local_cfg.get("base_url"),
                    model=resolved_model,
                    include_screen=include_screen,
                    window_title=window_title,
                    attachments=attachments,
                    history=history,
                    web_search=web_search,
                    active_skill=active_skill,
                ):
                    await sio.emit('local_stream_chunk', {"delta": delta, "done": False}, room=sid)
                await sio.emit('local_stream_chunk', {"delta": "", "done": True}, room=sid)
            except asyncio.CancelledError:
                await sio.emit('local_stream_chunk', {"delta": "", "done": True}, room=sid)
            except Exception as exc:
                await sio.emit('local_stream_chunk', {"delta": "", "done": True}, room=sid)
                await sio.emit('transcription', {"sender": "Aura", "text": f"⚠️ {exc}"}, room=sid)
            finally:
                await sio.emit('assistant_thinking', {"active": False, "include_screen": include_screen}, room=sid)

        active_local_tasks[sid] = asyncio.create_task(_run_stream())
        return

    if text:
        print(f"[SERVER DEBUG] Sending message to model: '{text}'")
        
        # Log User Input to Project History
        if audio_loop and audio_loop.project_manager:
            audio_loop.project_manager.log_chat("User", text)
            
        # Use the same 'send' method that worked for audio, as 'send_realtime_input' and 'send_client_content' seem unstable in this env
        # INJECT VIDEO FRAME IF AVAILABLE (VAD-style logic for Text Input)
        if audio_loop and audio_loop._latest_image_payload:
            print(f"[SERVER DEBUG] Piggybacking video frame with text input.")
            try:
                # Send frame first
                await audio_loop.session.send(input=audio_loop._latest_image_payload, end_of_turn=False)
            except Exception as e:
                print(f"[SERVER DEBUG] Failed to send piggyback frame: {e}")
                
        await audio_loop.session.send(input=text, end_of_turn=True)
        print(f"[SERVER DEBUG] Message sent to model successfully.")

import json
from datetime import datetime
from pathlib import Path

# ... (imports)

@sio.event
async def video_frame(sid, data):
    # data should contain 'image' which is binary (blob) or base64 encoded
    image_data = data.get('image')
    if image_data and audio_loop:
        # We don't await this because we don't want to block the socket handler
        # But send_frame is async, so we create a task
        asyncio.create_task(audio_loop.send_frame(image_data))

@sio.event
async def save_memory(sid, data):
    try:
        messages = data.get('messages', [])
        if not messages:
            print("No messages to save.")
            return

        # Ensure directory exists
        memory_dir = Path("long_term_memory")
        memory_dir.mkdir(exist_ok=True)

        # Generate filename
        # Use provided filename if available, else timestamp
        provided_name = data.get('filename')
        
        if provided_name:
            # Simple sanitization
            if not provided_name.endswith('.txt'):
                provided_name += '.txt'
            # Prevent directory traversal
            filename = memory_dir / Path(provided_name).name 
        else:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = memory_dir / f"memory_{timestamp}.txt"

        # Write to file
        with open(filename, 'w', encoding='utf-8') as f:
            for msg in messages:
                sender = msg.get('sender', 'Unknown')
                text = msg.get('text', '')
        print(f"Conversation saved to {filename}")
        await sio.emit('status', {'msg': 'Memory Saved Successfully'})

    except Exception as e:
        print(f"Error saving memory: {e}")
        await sio.emit('error', {'msg': f"Failed to save memory: {str(e)}"})

@sio.event
async def upload_memory(sid, data):
    print(f"Received memory upload request")
    try:
        memory_text = data.get('memory', '')
        if not memory_text:
            print("No memory data provided.")
            return

        if not audio_loop:
             print("[SERVER DEBUG] [Error] Audio loop is None. Cannot load memory.")
             await sio.emit('error', {'msg': "System not ready (Audio Loop inactive)"})
             return
        
        if not audio_loop.session:
             print("[SERVER DEBUG] [Error] Session is None. Cannot load memory.")
             await sio.emit('error', {'msg': "System not ready (No active session)"})
             return

        # Send to model
        print("Sending memory context to model...")
        context_msg = f"System Notification: The user has uploaded a long-term memory file. Please load the following context into your understanding. The format is a text log of previous conversations:\n\n{memory_text}"
        
        await audio_loop.session.send(input=context_msg, end_of_turn=True)
        print("Memory context sent successfully.")
        await sio.emit('status', {'msg': 'Memory Loaded into Context'})

    except Exception as e:
        print(f"Error uploading memory: {e}")
        await sio.emit('error', {'msg': f"Failed to upload memory: {str(e)}"})

@sio.event
async def discover_kasa(sid):
    print(f"Received discover_kasa request")
    try:
        devices = await kasa_agent.discover_devices()
        await sio.emit('kasa_devices', devices)
        await sio.emit('status', {'msg': f"Found {len(devices)} Kasa devices"})
        
        # Save to settings
        # devices is a list of full device info dicts. minimizing for storage.
        saved_devices = []
        for d in devices:
            saved_devices.append({
                "ip": d["ip"],
                "alias": d["alias"],
                "model": d["model"]
            })
        
        # Merge with existing to preserve any manual overrides? 
        # For now, just overwrite with latest scan result + previously known if we want to be fancy,
        # but user asked for "Any new devices that are scanned are added there".
        # A simple full persistence of current state is safest.
        SETTINGS["kasa_devices"] = saved_devices
        save_settings()
        print(f"[SERVER] Saved {len(saved_devices)} Kasa devices to settings.")
        
    except Exception as e:
        print(f"Error discovering kasa: {e}")
        await sio.emit('error', {'msg': f"Kasa Discovery Failed: {str(e)}"})

@sio.event
async def iterate_cad(sid, data):
    # data: { prompt: "make it bigger" }
    prompt = data.get('prompt')
    print(f"Received iterate_cad request: '{prompt}'")
    cad_agent = _get_cad_agent()
    pm = _get_project_manager()

    try:
        await sio.emit('status', {'msg': 'Iterating design...'})
        await sio.emit('cad_status', {'status': 'generating'})

        cad_output_dir = str(pm.get_current_project_path() / "cad")
        result = await cad_agent.iterate_prototype(prompt, output_dir=cad_output_dir)

        if result:
            info = f"{len(result.get('data', ''))} bytes (STL)"
            print(f"Sending updated CAD data: {info}")
            await sio.emit('cad_data', result)
            if 'file_path' in result:
                saved_path = pm.save_cad_artifact(result['file_path'], prompt)
                if saved_path:
                    print(f"[SERVER] Saved iterated CAD to {saved_path}")

            await sio.emit('status', {'msg': 'Design updated'})
        else:
            await sio.emit('error', {'msg': 'Failed to update design'})

    except Exception as e:
        print(f"Error iterating CAD: {e}")
        await sio.emit('error', {'msg': f"Iteration Error: {str(e)}"})

@sio.event
async def generate_cad(sid, data):
    # data: { prompt: "make a cube" }
    prompt = data.get('prompt')
    print(f"Received generate_cad request: '{prompt}'")
    cad_agent = _get_cad_agent()
    pm = _get_project_manager()

    try:
        await sio.emit('status', {'msg': 'Generating new design...'})
        await sio.emit('cad_status', {'status': 'generating'})

        cad_output_dir = str(pm.get_current_project_path() / "cad")
        result = await cad_agent.generate_prototype(prompt, output_dir=cad_output_dir)

        if result:
            info = f"{len(result.get('data', ''))} bytes (STL)"
            print(f"Sending newly generated CAD data: {info}")
            await sio.emit('cad_data', result)

            if 'file_path' in result:
                saved_path = pm.save_cad_artifact(result['file_path'], prompt)
                if saved_path:
                    print(f"[SERVER] Saved generated CAD to {saved_path}")

            await sio.emit('status', {'msg': 'Design generated'})
        else:
            await sio.emit('error', {'msg': 'Failed to generate design'})

    except Exception as e:
        print(f"Error generating CAD: {e}")
        await sio.emit('error', {'msg': f"Generation Error: {str(e)}"})

@sio.event
async def prompt_web_agent(sid, data):
    # data: { prompt: "find xyz" }
    prompt = data.get('prompt')
    print(f"Received web agent prompt: '{prompt}'")
    web_agent = _get_web_agent()

    try:
        await sio.emit('status', {'msg': 'Web Agent running...'})

        async def on_web_update(img_b64, log_msg):
            if img_b64:
                await sio.emit('browser_frame', {'image': img_b64, 'log': log_msg})
            elif log_msg:
                await sio.emit('status', {'msg': log_msg})

        await web_agent.run(prompt, update_callback=on_web_update)
        await sio.emit('status', {'msg': 'Web Agent finished'})

    except Exception as e:
        print(f"Error running Web Agent: {e}")
        await sio.emit('error', {'msg': f"Web Agent Error: {str(e)}"})

@sio.event
async def discover_printers(sid):
    print("Received discover_printers request")
    printer_agent = _get_printer_agent()

    try:
        printers = await printer_agent.discover_printers()
        await sio.emit('printer_list', printers)
        await sio.emit('status', {'msg': f"Found {len(printers)} printers"})
    except Exception as e:
        print(f"Error discovering printers: {e}")
        await sio.emit('error', {'msg': f"Printer Discovery Failed: {str(e)}"})

@sio.event
async def add_printer(sid, data):
    # data: { host: "192.168.1.50", name: "My Printer", type: "moonraker" }
    raw_host = data.get('host')
    name = data.get('name') or raw_host
    ptype = data.get('type', "moonraker")
    
    # Parse port if present
    if ":" in raw_host:
        host, port_str = raw_host.split(":")
        port = int(port_str)
    else:
        host = raw_host
        port = 80
    
    print(f"Received add_printer request: {host}:{port} ({ptype})")
    
    printer_agent = _get_printer_agent()
    try:
        camera_url = data.get('camera_url')
        printer = printer_agent.add_printer_manually(name, host, port=port, printer_type=ptype, camera_url=camera_url)
        
        # Save to settings
        new_printer_config = {
            "name": name,
            "host": host,
            "port": port,
            "type": ptype,
            "camera_url": camera_url
        }
        
        # Check if already exists to avoid duplicates
        exists = False
        for p in SETTINGS.get("printers", []):
            if p["host"] == host and p["port"] == port:
                exists = True
                break
        
        if not exists:
            if "printers" not in SETTINGS:
                SETTINGS["printers"] = []
            SETTINGS["printers"].append(new_printer_config)
            save_settings()
            print(f"[SERVER] Saved printer {name} to settings.")
        
        # Probe to confirm/correct type
        print(f"Probing {host} to confirm type...")
        # Try port 7125 (Moonraker) and 4408 (Fluidd/K1) 
        ports_to_try = [80, 7125, 4408]
        
        actual_type = "unknown"
        for port in ports_to_try:
             found_type = await printer_agent._probe_printer_type(host, port)
             if found_type.value != "unknown":
                 actual_type = found_type
                 # Update port if different
                 if port != 80:
                     printer.port = port
                 break
        
        if actual_type != "unknown" and actual_type != printer.printer_type:
             printer.printer_type = actual_type
             print(f"Corrected type to {actual_type.value} on port {printer.port}")
             
        # Refresh list for everyone
        printers = [p.to_dict() for p in printer_agent.printers.values()]
        await sio.emit('printer_list', printers)
        await sio.emit('status', {'msg': f"Added printer: {name}"})
        
    except Exception as e:
        print(f"Error adding printer: {e}")
        await sio.emit('error', {'msg': f"Failed to add printer: {str(e)}"})

@sio.event
async def print_stl(sid, data):
    print(f"Received print_stl request: {data}")
    printer_agent = _get_printer_agent()
    pm = _get_project_manager()

    try:
        stl_path = data.get('stl_path', 'current')
        printer_name = data.get('printer')
        profile = data.get('profile')

        if not printer_name:
            await sio.emit('error', {'msg': "No printer specified"})
            return

        await sio.emit('status', {'msg': f"Preparing print for {printer_name}..."})

        current_project_path = str(pm.get_current_project_path())
        resolved_stl = printer_agent._resolve_file_path(stl_path, current_project_path)
        
        if resolved_stl and os.path.exists(resolved_stl):
            # Open the STL in the CAD module for preview
            try:
                import base64
                with open(resolved_stl, 'rb') as f:
                    stl_data = f.read()
                stl_b64 = base64.b64encode(stl_data).decode('utf-8')
                stl_filename = os.path.basename(resolved_stl)
                
                print(f"[SERVER] Opening STL in CAD module: {stl_filename}")
                await sio.emit('cad_data', {
                    'format': 'stl',
                    'data': stl_b64,
                    'filename': stl_filename
                })
            except Exception as e:
                print(f"[SERVER] Warning: Could not preview STL: {e}")
        
        # Progress Callback
        async def on_slicing_progress(percent, message):
            await sio.emit('slicing_progress', {
                'printer': printer_name,
                'percent': percent,
                'message': message
            })
            if percent < 100:
                 await sio.emit('status', {'msg': f"Slicing: {percent}%"})

        result = await printer_agent.print_stl(
            stl_path, 
            printer_name, 
            profile,
            progress_callback=on_slicing_progress,
            root_path=current_project_path
        )
        
        await sio.emit('print_result', result)
        await sio.emit('status', {'msg': f"Print Job: {result.get('status', 'unknown')}"})
        
    except Exception as e:
        print(f"Error printing STL: {e}")
        await sio.emit('error', {'msg': f"Print Failed: {str(e)}"})

@sio.event
async def get_slicer_profiles(sid):
    """Get available OrcaSlicer profiles for manual selection."""
    print("Received get_slicer_profiles request")
    printer_agent = _get_printer_agent()

    try:
        profiles = printer_agent.get_available_profiles()
        await sio.emit('slicer_profiles', profiles)
    except Exception as e:
        print(f"Error getting slicer profiles: {e}")
        await sio.emit('error', {'msg': f"Failed to get profiles: {str(e)}"})

@sio.event
async def control_kasa(sid, data):
    # data: { ip, action: "on"|"off"|"brightness"|"color", value: ... }
    import ipaddress

    ip = str((data or {}).get('ip') or '').strip()
    action = str((data or {}).get('action') or '').strip().lower()
    if action not in {"on", "off", "brightness", "color"}:
        await sio.emit('error', {'msg': f"Invalid Kasa action: {action}"}, room=sid)
        return
    try:
        ip_obj = ipaddress.ip_address(ip)
        if not ip_obj.is_private:
            await sio.emit('error', {'msg': "Only local/private LAN device IPs are allowed."}, room=sid)
            return
    except ValueError:
        await sio.emit('error', {'msg': f"Invalid device IP address: {ip}"}, room=sid)
        return
    print(f"Kasa Control: {ip} -> {action}")
    
    try:
        success = False
        if action == "on":
            success = await kasa_agent.turn_on(ip)
        elif action == "off":
            success = await kasa_agent.turn_off(ip)
        elif action == "brightness":
            val = data.get('value')
            success = await kasa_agent.set_brightness(ip, val)
        elif action == "color":
            # value is {h, s, v} - convert to tuple for set_color
            h = data.get('value', {}).get('h', 0)
            s = data.get('value', {}).get('s', 100)
            v = data.get('value', {}).get('v', 100)
            success = await kasa_agent.set_color(ip, (h, s, v))
        
        if success:
            await sio.emit('kasa_update', {
                'ip': ip,
                'is_on': True if action == "on" else (False if action == "off" else None),
                'brightness': data.get('value') if action == "brightness" else None,
            })
 
        else:
             await sio.emit('error', {'msg': f"Failed to control device {ip}"})

    except Exception as e:
         print(f"Error controlling kasa: {e}")
         await sio.emit('error', {'msg': f"Kasa Control Error: {str(e)}"})

@sio.event
async def get_settings(sid):
    payload = {**SETTINGS, "default_user_name": SETTINGS.get("display_name") or "Rehan"}
    await sio.emit('settings', payload)

@sio.event
async def update_settings(sid, data):
    # Generic update
    print(f"Updating settings: {data}")
    
    # Handle specific keys if needed
    if "tool_permissions" in data:
        SETTINGS["tool_permissions"].update(data["tool_permissions"])
        if audio_loop:
            audio_loop.update_permissions(SETTINGS["tool_permissions"])
            
    if "face_auth_enabled" in data:
        SETTINGS["face_auth_enabled"] = data["face_auth_enabled"]
        # If turned OFF, maybe emit auth status true?
        if not data["face_auth_enabled"]:
             await sio.emit('auth_status', {'authenticated': True})
             # Stop auth loop if running?
             if authenticator:
                 authenticator.stop() 

    if "camera_flipped" in data:
        SETTINGS["camera_flipped"] = data["camera_flipped"]
        print(f"[SERVER] Camera flip set to: {data['camera_flipped']}")

    if "local_llm" in data and isinstance(data["local_llm"], dict):
        if "local_llm" not in SETTINGS or not isinstance(SETTINGS["local_llm"], dict):
            SETTINGS["local_llm"] = {}
        incoming = data["local_llm"]
        if "enabled" in incoming:
            SETTINGS["local_llm"]["enabled"] = bool(incoming["enabled"])
        if "base_url" in incoming and isinstance(incoming["base_url"], str) and incoming["base_url"].strip():
            SETTINGS["local_llm"]["base_url"] = incoming["base_url"].strip()
        if "model" in incoming and isinstance(incoming["model"], str) and incoming["model"].strip():
            SETTINGS["local_llm"]["model"] = incoming["model"].strip()
            print(f"[SERVER] Local LLM model set to: {SETTINGS['local_llm']['model']}")

    if "voice_stt" in data and isinstance(data["voice_stt"], dict):
        if "voice_stt" not in SETTINGS or not isinstance(SETTINGS["voice_stt"], dict):
            SETTINGS["voice_stt"] = {}
        incoming_stt = data["voice_stt"]
        if "engine" in incoming_stt:
            SETTINGS["voice_stt"]["engine"] = str(incoming_stt["engine"]).strip().lower()
        if "language" in incoming_stt:
            SETTINGS["voice_stt"]["language"] = str(incoming_stt["language"]).strip().lower()
        status = live_voice_agent.configure(
            engine=SETTINGS["voice_stt"].get("engine"),
            language=SETTINGS["voice_stt"].get("language"),
        )
        print(f"[SERVER] Voice STT configured: {status}")
        await sio.emit('voice_stt_status', status)

    save_settings()
    # Broadcast new full settings
    await sio.emit('settings', SETTINGS)


# Deprecated/Mapped for compatibility if frontend still uses specific events
@sio.event
async def get_voice_stt_status(sid, data=None):
    stt_cfg = SETTINGS.get("voice_stt", {})
    if isinstance(stt_cfg, dict) and stt_cfg:
        live_voice_agent.configure(engine=stt_cfg.get("engine"), language=stt_cfg.get("language"))
    await sio.emit('voice_stt_status', live_voice_agent.get_status(), room=sid)

@sio.event
async def get_tool_permissions(sid):
    await sio.emit('tool_permissions', SETTINGS["tool_permissions"])

@sio.event
async def update_tool_permissions(sid, data):
    print(f"Updating permissions (legacy event): {data}")
    SETTINGS["tool_permissions"].update(data)
    save_settings()
    
    if audio_loop:
        audio_loop.update_permissions(SETTINGS["tool_permissions"])
    # Broadcast update to all
    await sio.emit('tool_permissions', SETTINGS["tool_permissions"])

@sio.event
async def get_system_stats(sid):
    await sio.emit('system_stats', get_system_telemetry(SERVER_START_TIME), room=sid)

if __name__ == "__main__":
    uvicorn.run(
        "server:app_socketio", 
        host="127.0.0.1", 
        port=8000, 
        reload=False, # Reload enabled causes spawn of worker which might miss the event loop policy patch
        loop="asyncio",
        reload_excludes=["temp_cad_gen.py", "output.stl", "*.stl"]
    )
