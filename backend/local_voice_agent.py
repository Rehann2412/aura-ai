"""Offline hands-free Live Talk agent using PyAudio + RMS VAD + faster-whisper (with optional TinyASR)."""

from __future__ import annotations

import asyncio
import importlib.util
import os
import tempfile
import threading
import time
import wave
from typing import Any, Callable

import numpy as np
import pyaudio


SUPPORTED_STT_ENGINES = ("faster-whisper", "tinyasr")


def is_tinyasr_available() -> bool:
    """Return True if the optional Telegram TinyASR package is installed."""
    return importlib.util.find_spec("tinyasr") is not None


HALLUCINATION_PHRASES = {
    "thank you",
    "thank you very much",
    "thanks for watching",
    "you",
    "yeah",
    "i'm going",
    "bye",
    "subtitle",
    "subtitles",
}


class LocalVoiceAgent:
    """Listens to the microphone, detects speech pauses, and transcribes locally."""

    def __init__(
        self,
        model_size: str = "base",
        rms_threshold: int = 950,
        silence_seconds: float = 1.0,
        engine: str = "faster-whisper",
        language: str = "en",
    ) -> None:
        self.model_size = model_size
        self.rms_threshold = rms_threshold
        self.silence_seconds = silence_seconds
        self.engine = engine if engine in SUPPORTED_STT_ENGINES else "faster-whisper"
        self.language = (language or "en").strip().lower()
        self._model = None
        self._tinyasr_model = None
        self._running = False
        self._muted = False
        self._thread: threading.Thread | None = None
        self._loop: asyncio.AbstractEventLoop | None = None
        self._on_transcript: Callable[[str], Any] | None = None
        self._on_status: Callable[[str], Any] | None = None

    def configure(self, engine: str | None = None, language: str | None = None) -> dict[str, Any]:
        """Update STT engine/language safely; falls back to faster-whisper if TinyASR isn't installed."""
        if engine is not None:
            requested = str(engine).strip().lower()
            if requested in SUPPORTED_STT_ENGINES:
                self.engine = requested
                self._tinyasr_model = None
        if language is not None and str(language).strip():
            self.language = str(language).strip().lower()
            self._tinyasr_model = None
        return self.get_status()

    def get_status(self) -> dict[str, Any]:
        tinyasr_ready = is_tinyasr_available()
        effective = "tinyasr" if (self.engine == "tinyasr" and tinyasr_ready) else "faster-whisper"
        return {
            "engine": self.engine,
            "effective_engine": effective,
            "language": self.language,
            "tinyasr_available": tinyasr_ready,
            "fallback_active": self.engine == "tinyasr" and not tinyasr_ready,
        }

    def _ensure_model(self):
        if self.engine == "tinyasr":
            if is_tinyasr_available():
                if self._tinyasr_model is None:
                    from tinyasr import Model

                    lang = self.language if self.language and self.language != "auto" else "en"
                    self._tinyasr_model = Model(lang, threads=2, offline=True)
                return ("tinyasr", self._tinyasr_model)
            print("[LIVE TALK] tinyasr not installed (no Windows wheel yet); falling back to faster-whisper.")
        if self._model is None:
            from faster_whisper import WhisperModel

            self._model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
        return ("faster-whisper", self._model)

    def _transcribe_with_tinyasr(self, model: Any, audio_bytes: bytes, rate: int) -> str:
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp_path = tmp.name
            with wave.open(tmp_path, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(rate)
                wf.writeframes(audio_bytes)
            result = model.transcribe(tmp_path, language=self.language or "en")
            return str(getattr(result, "text", "") or "").strip()
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

    def start(
        self,
        loop: asyncio.AbstractEventLoop,
        on_transcript: Callable[[str], Any],
        on_status: Callable[[str], Any] | None = None,
    ) -> None:
        if self._running:
            return
        self._loop = loop
        self._on_transcript = on_transcript
        self._on_status = on_status
        self._running = True
        self._thread = threading.Thread(target=self._listen_loop, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._running = False
        self._muted = False
        self._emit_status("stopped")

    def set_muted(self, muted: bool) -> None:
        self._muted = bool(muted)

    def _emit_status(self, status: str) -> None:
        if self._loop and self._on_status:
            asyncio.run_coroutine_threadsafe(self._on_status(status), self._loop)

    def _emit_transcript(self, text: str) -> None:
        if self._loop and self._on_transcript:
            asyncio.run_coroutine_threadsafe(self._on_transcript(text), self._loop)

    def _listen_loop(self) -> None:
        pa = pyaudio.PyAudio()
        stream = None
        try:
            self._emit_status("loading")
            active_engine, model = self._ensure_model()

            rate = 16000
            chunk_size = 1024
            stream = pa.open(
                format=pyaudio.paInt16,
                channels=1,
                rate=rate,
                input=True,
                frames_per_buffer=chunk_size,
            )
            self._emit_status("listening")

            frames: list[bytes] = []
            speaking = False
            last_voice_time = 0.0

            while self._running:
                raw = stream.read(chunk_size, exception_on_overflow=False)
                if self._muted:
                    frames = []
                    speaking = False
                    continue

                pcm = np.frombuffer(raw, dtype=np.int16)
                rms = float(np.sqrt(np.mean(pcm.astype(np.float32) ** 2)))

                if rms >= self.rms_threshold:
                    if not speaking:
                        speaking = True
                        frames = []
                    frames.append(raw)
                    last_voice_time = time.time()
                elif speaking:
                    frames.append(raw)
                    if time.time() - last_voice_time >= self.silence_seconds:
                        speaking = False
                        audio_bytes = b"".join(frames)
                        frames = []

                        # Skip tiny accidental clicks (< 0.6s)
                        if len(audio_bytes) < rate * 2 * 0.6:
                            continue

                        self._emit_status("transcribing")
                        if active_engine == "tinyasr":
                            text = self._transcribe_with_tinyasr(model, audio_bytes, rate)
                        else:
                            audio_f32 = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
                            segments, _ = model.transcribe(
                                audio_f32,
                                language=self.language or "en",
                                initial_prompt="Rehan, Aura, coding, screen, Hinglish, tumhara naam kya hai, tumko banaya kaun",
                                vad_filter=True,
                                no_speech_threshold=0.55,
                                log_prob_threshold=-0.8,
                            )
                            valid_parts = []
                            for seg in segments:
                                if getattr(seg, "no_speech_prob", 0.0) > 0.6:
                                    continue
                                t = seg.text.strip()
                                if t:
                                    valid_parts.append(t)
                            text = " ".join(valid_parts).strip()
                        norm = text.lower().strip(".,!? ")
                        if text and norm not in HALLUCINATION_PHRASES and len(norm) >= 2:
                            self._emit_transcript(text)
                        if self._running:
                            self._emit_status("listening")
        except Exception as exc:
            print(f"[LIVE TALK] Error: {exc}")
            self._emit_status("stopped")
        finally:
            if stream is not None:
                try:
                    stream.stop_stream()
                    stream.close()
                except Exception:
                    pass
            pa.terminate()
