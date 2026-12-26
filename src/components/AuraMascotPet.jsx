import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Monitor, Mic, Sparkles, X, EyeOff } from 'lucide-react';

const electron = typeof window !== 'undefined' && typeof window.require === 'function'
    ? window.require('electron')
    : null;
const ipcRenderer = electron?.ipcRenderer || null;

const AuraMascotPet = ({
    isThinking = false,
    isLiveTalkEnabled = false,
    isScreenWatchEnabled = false,
    isDesktopWindow = false,
    onAnalyzeScreen,
    onToggleLiveTalk,
    onOpenCommands,
    onHide,
}) => {
    const [pos, setPos] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('aura_mascot_pos') || 'null');
            if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') return saved;
        } catch {}
        return { x: Math.max(280, window.innerWidth - 110), y: 110 };
    });
    const [isDragging, setIsDragging] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [isBlinking, setIsBlinking] = useState(false);
    const dragOffset = useRef({ x: 0, y: 0 });
    const movedRef = useRef(false);

    // Periodic cute blink
    useEffect(() => {
        const interval = setInterval(() => {
            setIsBlinking(true);
            setTimeout(() => setIsBlinking(false), 160);
        }, 3800);
        return () => clearInterval(interval);
    }, []);

    // Keep within viewport on resize
    useEffect(() => {
        const onResize = () => {
            setPos((prev) => ({
                x: Math.min(Math.max(48, prev.x), window.innerWidth - 72),
                y: Math.min(Math.max(56, prev.y), window.innerHeight - 96),
            }));
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        if (!isDragging) return;
        let rafId = null;
        let pendingDx = 0;
        let pendingDy = 0;

        const flushMove = () => {
            rafId = null;
            if (isDesktopWindow && ipcRenderer && (pendingDx !== 0 || pendingDy !== 0)) {
                ipcRenderer.send('pet-move', { dx: pendingDx, dy: pendingDy });
                pendingDx = 0;
                pendingDy = 0;
            }
        };

        const onMove = (e) => {
            movedRef.current = true;
            if (isDesktopWindow && ipcRenderer) {
                pendingDx += e.screenX - dragOffset.current.x;
                pendingDy += e.screenY - dragOffset.current.y;
                dragOffset.current = { x: e.screenX, y: e.screenY };
                if (!rafId) rafId = requestAnimationFrame(flushMove);
                return;
            }
            const nx = Math.min(Math.max(48, e.clientX - dragOffset.current.x), window.innerWidth - 72);
            const ny = Math.min(Math.max(56, e.clientY - dragOffset.current.y), window.innerHeight - 96);
            setPos({ x: nx, y: ny });
        };
        const onUp = () => {
            if (rafId) {
                cancelAnimationFrame(rafId);
                flushMove();
            }
            setIsDragging(false);
            if (!isDesktopWindow) {
                setPos((curr) => {
                    localStorage.setItem('aura_mascot_pos', JSON.stringify(curr));
                    return curr;
                });
            }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [isDragging, isDesktopWindow]);

    const statusBubble = isThinking
        ? 'Thinking...'
        : isLiveTalkEnabled
        ? 'Listening...'
        : isScreenWatchEnabled
        ? 'Watching'
        : null;

    const openLeft = isDesktopWindow ? true : pos.x > window.innerWidth / 2;

    const setIgnoreMouse = (ignore) => {
        if (isDesktopWindow && ipcRenderer) {
            ipcRenderer.send('pet-ignore-mouse', ignore);
        }
    };

    return (
        <div
            className={`${isDesktopWindow ? 'fixed inset-0 flex items-center justify-end pr-4 pointer-events-none' : 'fixed z-40'} select-none`}
            style={isDesktopWindow ? undefined : { left: pos.x, top: pos.y, transform: 'translate(-50%, -50%)' }}
        >
            {/* Status Mini Pill */}
            <AnimatePresence>
                {statusBubble && !showMenu && (
                    <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-zinc-900/90 dark:bg-white/95 text-white dark:text-zinc-900 text-[10px] font-medium shadow-md"
                    >
                        {statusBubble}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Quick Help Popover on Click */}
            <AnimatePresence>
                {showMenu && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: 4 }}
                        onMouseEnter={() => setIgnoreMouse(false)}
                        onMouseLeave={() => setIgnoreMouse(true)}
                        className={`pointer-events-auto absolute top-1 w-48 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-xl p-1.5 text-xs ${
                            openLeft ? 'right-14' : 'left-14'
                        }`}
                    >
                        <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                            <span>Aura Companion</span>
                            <button
                                type="button"
                                onClick={() => setShowMenu(false)}
                                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                            >
                                <X size={11} />
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                if (isDesktopWindow && ipcRenderer) {
                                    ipcRenderer.send('pet-action', 'analyze-screen');
                                } else {
                                    onAnalyzeScreen && onAnalyzeScreen();
                                }
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-left"
                        >
                            <Monitor size={13} className="text-sky-600" />
                            <span>Analyze Screen</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                if (isDesktopWindow && ipcRenderer) {
                                    ipcRenderer.send('pet-action', 'toggle-voice');
                                } else {
                                    onToggleLiveTalk && onToggleLiveTalk();
                                }
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-left"
                        >
                            <Mic size={13} className={isLiveTalkEnabled ? 'text-rose-500' : 'text-emerald-600'} />
                            <span>{isLiveTalkEnabled ? 'Stop Voice Talk' : 'Start Voice Talk'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                if (isDesktopWindow && ipcRenderer) {
                                    ipcRenderer.send('pet-action', 'open-commands');
                                } else {
                                    onOpenCommands && onOpenCommands();
                                }
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-left"
                        >
                            <Sparkles size={13} className="text-violet-500" />
                            <span>Quick Commands</span>
                        </button>
                        <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                if (isDesktopWindow && ipcRenderer) {
                                    ipcRenderer.send('pet-action', 'hide-pet');
                                } else {
                                    onHide && onHide();
                                }
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-zinc-500 hover:text-rose-600 text-left"
                        >
                            <EyeOff size={13} />
                            <span>Hide Pet</span>
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Floating Pixel-Art Aura Bot */}
            <motion.button
                type="button"
                aria-label="Aura Mascot Pet"
                title="Drag to move · Click for quick help"
                onMouseEnter={() => setIgnoreMouse(false)}
                onMouseLeave={() => {
                    if (!isDragging && !showMenu) setIgnoreMouse(true);
                }}
                onMouseDown={(e) => {
                    setIgnoreMouse(false);
                    movedRef.current = false;
                    dragOffset.current = isDesktopWindow
                        ? { x: e.screenX, y: e.screenY }
                        : { x: e.clientX - pos.x, y: e.clientY - pos.y };
                    setIsDragging(true);
                }}
                onClick={() => {
                    if (!movedRef.current) setShowMenu((v) => !v);
                }}
                animate={{
                    y: isDragging ? 0 : [0, -6, 0],
                    scale: isThinking ? [1, 1.05, 1] : 1,
                }}
                transition={{
                    y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                    scale: { duration: 1.1, repeat: isThinking ? Infinity : 0 },
                }}
                className="pointer-events-auto relative group focus:outline-none cursor-grab active:cursor-grabbing"
            >
                {/* Glow halo when active */}
                {(isThinking || isLiveTalkEnabled || isScreenWatchEnabled) && (
                    <span
                        className={`absolute inset-0 rounded-full blur-md opacity-45 animate-pulse ${
                            isLiveTalkEnabled ? 'bg-rose-400' : isScreenWatchEnabled ? 'bg-sky-400' : 'bg-indigo-400'
                        }`}
                    />
                )}

                {/* Pixel-Art Cloud/Bot SVG Character */}
                <svg
                    width="54"
                    height="58"
                    viewBox="0 0 32 34"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    shapeRendering="crispEdges"
                    className="relative drop-shadow-[0_6px_10px_rgba(15,23,42,0.22)] transition-transform group-hover:scale-105"
                >
                    {/* Cute fluffy cloud/aura silhouette */}
                    <rect x="9" y="2" width="14" height="3" fill="#3B82F6" />
                    <rect x="6" y="4" width="20" height="4" fill="#60A5FA" />
                    <rect x="3" y="7" width="26" height="10" rx="2" fill="#3B82F6" />
                    <rect x="5" y="6" width="22" height="11" fill="#60A5FA" />
                    <rect x="7" y="4" width="18" height="3" fill="#93C5FD" />

                    {/* Visor Screen */}
                    <rect x="7" y="8" width="18" height="9" fill="#0F172A" />
                    <rect x="8" y="9" width="16" height="7" fill="#1E293B" />

                    {/* Animated Eyes / Spark */}
                    {isBlinking ? (
                        <>
                            <rect x="10" y="12" width="4" height="1" fill="#38BDF8" />
                            <rect x="18" y="12" width="4" height="1" fill="#38BDF8" />
                        </>
                    ) : isThinking ? (
                        <>
                            <rect x="10" y="11" width="3" height="3" fill="#FBBF24" />
                            <rect x="15" y="11" width="2" height="3" fill="#38BDF8" />
                            <rect x="19" y="11" width="3" height="3" fill="#FBBF24" />
                        </>
                    ) : (
                        <>
                            <rect x="10" y="10" width="3" height="4" fill="#38BDF8" />
                            <rect x="11" y="10" width="1" height="1" fill="#E0F2FE" />
                            <rect x="19" y="10" width="3" height="4" fill="#38BDF8" />
                            <rect x="20" y="10" width="1" height="1" fill="#E0F2FE" />
                        </>
                    )}

                    {/* Cute Body */}
                    <rect x="9" y="18" width="14" height="7" fill="#2563EB" />
                    <rect x="10" y="18" width="12" height="6" fill="#3B82F6" />
                    {/* Mini infinity badge on chest */}
                    <rect x="12" y="20" width="3" height="2" fill="#BAE6FD" />
                    <rect x="17" y="20" width="3" height="2" fill="#BAE6FD" />
                    <rect x="15" y="21" width="2" height="1" fill="#7DD3FC" />

                    {/* Little Arms */}
                    <rect x="6" y="19" width="3" height="4" fill="#60A5FA" />
                    <rect x="23" y="19" width="3" height="4" fill="#60A5FA" />

                    {/* Little Feet */}
                    <rect x="10" y="25" width="4" height="3" fill="#1D4ED8" />
                    <rect x="18" y="25" width="4" height="3" fill="#1D4ED8" />

                    {/* Floating Ground Shadow */}
                    <ellipse cx="16" cy="31" rx="7" ry="1.5" fill="#0F172A" fillOpacity="0.22" />
                </svg>
            </motion.button>
        </div>
    );
};

export default AuraMascotPet;
