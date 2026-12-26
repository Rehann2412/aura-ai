"""Lightweight system telemetry helper for Aura AI."""

from __future__ import annotations

import os
import platform
import shutil
import socket
import time
from typing import Any


def get_system_telemetry(start_time: float) -> dict[str, Any]:
    """Return host, runtime, disk, and backend uptime telemetry."""
    disk = shutil.disk_usage(os.path.abspath(os.sep))
    gb = 1024 ** 3
    data: dict[str, Any] = {
        "hostname": socket.gethostname(),
        "os": f"{platform.system()} {platform.release()}",
        "architecture": platform.machine(),
        "python_version": platform.python_version(),
        "cpu_count": os.cpu_count() or 1,
        "disk_free_gb": round(disk.free / gb, 1),
        "disk_total_gb": round(disk.total / gb, 1),
        "uptime_seconds": max(0, int(time.time() - start_time)),
    }

    try:
        import psutil  # type: ignore

        data["cpu_percent"] = round(psutil.cpu_percent(interval=None), 1)
        mem = psutil.virtual_memory()
        data["memory_percent"] = round(mem.percent, 1)
        data["memory_used_gb"] = round(mem.used / gb, 1)
        data["memory_total_gb"] = round(mem.total / gb, 1)
    except Exception:
        pass

    return data
