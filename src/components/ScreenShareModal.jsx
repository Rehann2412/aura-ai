import React, { useState, useMemo } from 'react';
import { Lock, Monitor, AppWindow, ChevronDown, X, RefreshCw } from 'lucide-react';

const ScreenShareModal = ({
    isOpen,
    sources = [],
    isLoading = false,
    onRefresh,
    onSelectSource,
    onClose,
}) => {
    const [mode, setMode] = useState('window'); // 'window' | 'screen'
    const [dropdownOpen, setDropdownOpen] = useState(false);

    const filtered = useMemo(
        () => sources.filter((s) => (mode === 'screen' ? s.kind === 'screen' : s.kind === 'window')),
        [sources, mode]
    );

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-4xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            Capture with Aura AI
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                            <Lock size={11} />
                            <span>Screen sharing is local &amp; private</span>
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={onRefresh}
                            title="Refresh windows"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Mode Selector Dropdown ("Share your window" / "Share your display") */}
                <div className="px-5 pt-4 pb-2 relative">
                    <div className="relative inline-block">
                        <button
                            type="button"
                            onClick={() => setDropdownOpen((v) => !v)}
                            className="inline-flex items-center justify-between gap-4 min-w-[220px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:border-sky-400 transition-colors"
                        >
                            <span className="flex items-center gap-2">
                                {mode === 'window' ? <AppWindow size={14} className="text-sky-600" /> : <Monitor size={14} className="text-sky-600" />}
                                <span>{mode === 'window' ? 'Share your window' : 'Share your display'}</span>
                            </span>
                            <ChevronDown size={14} className="text-zinc-400" />
                        </button>

                        {dropdownOpen && (
                            <div className="absolute left-0 top-full mt-1.5 w-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl py-1 z-30 text-xs">
                                <button
                                    type="button"
                                    onClick={() => { setMode('window'); setDropdownOpen(false); }}
                                    className={`w-full flex items-center gap-2 px-3.5 py-2 text-left transition-colors ${
                                        mode === 'window'
                                            ? 'bg-sky-600 text-white font-medium'
                                            : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                                    }`}
                                >
                                    <AppWindow size={13} />
                                    <span>Share your window</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setMode('screen'); setDropdownOpen(false); }}
                                    className={`w-full flex items-center gap-2 px-3.5 py-2 text-left transition-colors ${
                                        mode === 'screen'
                                            ? 'bg-sky-600 text-white font-medium'
                                            : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                                    }`}
                                >
                                    <Monitor size={13} />
                                    <span>Share your display</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Live Thumbnail Grid */}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                    {isLoading && filtered.length === 0 ? (
                        <div className="py-16 text-center text-xs text-zinc-400">
                            Capturing live window previews...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-16 text-center text-xs text-zinc-400">
                            No {mode === 'screen' ? 'displays' : 'open windows'} found. Try switching to {mode === 'screen' ? 'Share your window' : 'Share your display'}.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {filtered.map((src) => (
                                <button
                                    key={src.id}
                                    type="button"
                                    onClick={() => onSelectSource(src)}
                                    className="group flex flex-col text-left rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/50 hover:border-sky-500 hover:ring-2 hover:ring-sky-500/20 p-2 transition-all"
                                >
                                    <div className="flex items-center gap-1.5 mb-2 min-w-0">
                                        {src.appIcon ? (
                                            <img src={src.appIcon} alt="" className="w-4 h-4 rounded-xs shrink-0 object-contain" />
                                        ) : src.kind === 'screen' ? (
                                            <Monitor size={13} className="text-sky-500 shrink-0" />
                                        ) : (
                                            <AppWindow size={13} className="text-zinc-400 shrink-0" />
                                        )}
                                        <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-200 truncate">
                                            {src.name}
                                        </span>
                                    </div>
                                    <div className="w-full aspect-video rounded-lg overflow-hidden bg-zinc-900 border border-zinc-200/70 dark:border-zinc-700 flex items-center justify-center">
                                        {src.thumbnail ? (
                                            <img
                                                src={src.thumbnail}
                                                alt={src.name}
                                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                                            />
                                        ) : (
                                            <Monitor size={24} className="text-zinc-600" />
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Click any window or display to analyze it locally with Ollama Vision</span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 font-medium"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ScreenShareModal;
