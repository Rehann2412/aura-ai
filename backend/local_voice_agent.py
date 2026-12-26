"""Offline hands-free Live Talk agent using PyAudio + RMS VAD + faster-whisper."""

from __future__ import annotations

import asyncio
import threading
import time
from typing import Any, Callable

import numpy as np
import pyaudio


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
    ) -> None:
        self.model_size = model_size
        self.rms_threshold = rms_threshold
        self.silence_seconds = silence_seconds
        self._model = None
        self._running = False
        self._muted = False
        self._thread: threading.Thread | None = None
        self._loop: asyncio.AbstractEventLoop | None = None
        self._on_transcript: Callable[[str], Any] | None = None
        self._on_status: Callable[[str], Any] | None = None

    def _ensure_model(self):
        if self._model is None:
            from faster_whisper import WhisperModel

            self._model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
        return self._model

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
            model = self._ensure_model()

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
                        audio_f32 = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
                        segments, _ = model.transcribe(
                            audio_f32,
                            language="en",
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
