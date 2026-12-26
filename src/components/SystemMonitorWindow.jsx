import React, { useEffect, useState } from 'react';
import { Activity, Cpu, HardDrive, Server, X } from 'lucide-react';

const formatUptime = (seconds = 0) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}h ${mins}m ${secs}s`;
};

const SystemMonitorWindow = ({
    socket,
    isConnected,
    position,
    onMouseDown,
    onClose,
    activeDragElement,
    isModularMode,
}) => {
    const [stats, setStats] = useState(null);

    useEffect(() => {
        if (!socket) return;

        const handleStats = (data) => {
            setStats(data);
        };

        socket.on('system_stats', handleStats);
        socket.emit('get_system_stats');

        const interval = setInterval(() => {
            socket.emit('get_system_stats');
        }, 4000);

        return () => {
            socket.off('system_stats', handleStats);
            clearInterval(interval);
        };
    }, [socket]);

    return (
        <div
            id="system-monitor"
            onMouseDown={onMouseDown}
            className={`fixed z-40 w-80 bg-white border border-zinc-200 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.12)] p-4 text-xs text-zinc-700 select-none ${
                isModularMode ? (activeDragElement === 'system-monitor' ? 'ring-2 ring-emerald-500' : 'ring-1 ring-amber-400/60') : ''
            }`}
            style={{
                left: position.x,
                top: position.y,
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'auto'
            }}
        >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5 mb-3">
                <div className="flex items-center gap-2 font-semibold text-zinc-900">
                    <Activity size={15} className="text-sky-600" />
                    <span>Aura Telemetry</span>
                </div>
                <button
                    onClick={onClose}
                    className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
                    title="Close Telemetry"
                >
                    <X size={14} />
                </button>
            </div>

            {!stats ? (
                <div className="py-6 text-center text-zinc-400">Loading telemetry...</div>
            ) : (
                <div className="space-y-2">
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2">
                        <span className="flex items-center gap-1.5 text-zinc-500"><Server size={13} /> Host</span>
                        <span className="font-mono font-medium text-zinc-900">{stats.hostname}</span>
                    </div>
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2">
                        <span className="flex items-center gap-1.5 text-zinc-500"><Cpu size={13} /> OS / Python</span>
                        <span className="font-mono text-zinc-800">{stats.os} · Py {stats.python_version}</span>
                    </div>
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2">
                        <span className="flex items-center gap-1.5 text-zinc-500"><HardDrive size={13} /> Disk Free</span>
                        <span className="font-mono font-medium text-emerald-700">{stats.disk_free_gb} / {stats.disk_total_gb} GB</span>
                    </div>
                    {typeof stats.memory_percent === 'number' && (
                        <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2">
                            <span className="text-zinc-500">Memory</span>
                            <span className="font-mono font-medium text-amber-700">{stats.memory_percent}% ({stats.memory_used_gb}/{stats.memory_total_gb} GB)</span>
                        </div>
                    )}
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2">
                        <span className="text-zinc-500">Backend Uptime</span>
                        <span className="font-mono text-zinc-900">{formatUptime(stats.uptime_seconds)}</span>
                    </div>
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-100 rounded-xl px-3 py-2 text-[11px]">
                        <span className="text-zinc-500">Voice Core</span>
                        <span className={isConnected ? 'text-emerald-600 font-semibold' : 'text-zinc-400 font-medium'}>
                            {isConnected ? 'ONLINE' : 'STANDBY'}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SystemMonitorWindow;
