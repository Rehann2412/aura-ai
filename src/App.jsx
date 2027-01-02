import React, { useEffect, useState, useRef, Suspense, lazy } from 'react';
import io from 'socket.io-client';

import Visualizer from './components/Visualizer';
const CadWindow = lazy(() => import('./components/CadWindow'));
import BrowserWindow from './components/BrowserWindow';
import ChatModule from './components/ChatModule';
import { Mic, MicOff, Settings, X, Minus, Power, Video, VideoOff, Layout, Hand, Printer, Clock, Box, Globe, Lightbulb, Activity, Monitor, MessageSquare, Sparkles, ChevronRight, PanelLeftClose, PanelLeftOpen, RotateCcw, Command, Folder, Plus, Trash2, Search, Bot, Pin, MoreVertical, Pencil } from 'lucide-react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import ConfirmationPopup from './components/ConfirmationPopup';
import AuthLock from './components/AuthLock';
import KasaWindow from './components/KasaWindow';
import PrinterWindow from './components/PrinterWindow';
import SettingsWindow from './components/SettingsWindow';
import SystemMonitorWindow from './components/SystemMonitorWindow';
import CommandPalette from './components/CommandPalette';
import AuraLogo from './components/AuraLogo';
import SplashScreen from './components/SplashScreen';
import AuraMascotPet from './components/AuraMascotPet';
import ScreenShareModal from './components/ScreenShareModal';

const ACCENT_THEMES = {
    cyan: { glow: 'bg-cyan-900/10', title: 'text-cyan-400', dot: 'bg-cyan-400' },
    emerald: { glow: 'bg-emerald-900/10', title: 'text-emerald-400', dot: 'bg-emerald-400' },
    violet: { glow: 'bg-violet-900/10', title: 'text-violet-400', dot: 'bg-violet-400' },
    amber: { glow: 'bg-amber-900/10', title: 'text-amber-400', dot: 'bg-amber-400' },
};



const electron = typeof window !== 'undefined' && window.auraDesktop?.isElectron
    ? window.auraDesktop
    : null;
const ipcRenderer = electron || { send: () => {}, invoke: async () => null, on: () => {}, removeListener: () => {} };
const socketAuthToken = electron?.getAuthToken ? electron.getAuthToken() : undefined;
const socket = io('http://127.0.0.1:8000', socketAuthToken ? { auth: { token: socketAuthToken } } : undefined);

function App() {
    const [status, setStatus] = useState('Disconnected');
    const [socketConnected, setSocketConnected] = useState(socket.connected); // Track socket connection reactively
    // Auth State
    const [isAuthenticated, setIsAuthenticated] = useState(() => {
        // Optimistically assume authenticated if face auth is NOT enabled
        return localStorage.getItem('face_auth_enabled') !== 'true';
    });

    // Initialize from LocalStorage to prevent flash of UI
    const [isLockScreenVisible, setIsLockScreenVisible] = useState(() => {
        const saved = localStorage.getItem('face_auth_enabled');
        // If saved is 'true', we MUST start locked.
        // If 'false' or null (default off), we start unlocked.
        return saved === 'true';
    });

    // Local state for tracking settings, also init from local storage
    const [faceAuthEnabled, setFaceAuthEnabled] = useState(() => {
        return localStorage.getItem('face_auth_enabled') === 'true';
    });


    const [isConnected, setIsConnected] = useState(false); // Voice starts in standby until user clicks Voice
    const [isMuted, setIsMuted] = useState(true); // Mic state DEFAULT MUTED
    const [isVideoOn, setIsVideoOn] = useState(false); // Video state
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [cadData, setCadData] = useState(null);
    const [cadThoughts, setCadThoughts] = useState(''); // Streaming AI thoughts
    const [cadRetryInfo, setCadRetryInfo] = useState({ attempt: 1, maxAttempts: 3, error: null }); // Retry status
    const [browserData, setBrowserData] = useState({ image: null, logs: [] });
    const [confirmationRequest, setConfirmationRequest] = useState(null); // { id, tool, args }
    const [kasaDevices, setKasaDevices] = useState([]);
    const [showKasaWindow, setShowKasaWindow] = useState(false);
    const [showPrinterWindow, setShowPrinterWindow] = useState(false);
    const [showCadWindow, setShowCadWindow] = useState(false);
    const [showBrowserWindow, setShowBrowserWindow] = useState(false);
    const [showSystemMonitor, setShowSystemMonitor] = useState(false);
    const [isScreenWatchEnabled, setIsScreenWatchEnabled] = useState(false);
    const [isWebSearchEnabled, setIsWebSearchEnabled] = useState(false);
    const [availableSkills, setAvailableSkills] = useState([]);
    const [activeSkill, setActiveSkill] = useState('');
    const [isVoiceMode, setIsVoiceMode] = useState(false);
    const [isCompactMode, setIsCompactMode] = useState(false);
    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
    const [showSplash, setShowSplash] = useState(true);
    const [isThinking, setIsThinking] = useState(false);
    const [screenPreview, setScreenPreview] = useState(null);
    const [attachments, setAttachments] = useState([]);
    const [openWindows, setOpenWindows] = useState([]);
    const [selectedWindow, setSelectedWindow] = useState('');
    const [streamingText, setStreamingText] = useState('');
    const [activeLocalModel, setActiveLocalModel] = useState('auto');
    const [availableModels, setAvailableModels] = useState(['qwen2.5vl:3b']);
    const [theme, setTheme] = useState(() => localStorage.getItem('aura_theme') || 'light');
    const [showMascot, setShowMascot] = useState(() => localStorage.getItem('aura_mascot_enabled') !== 'false');
    const [showScreenShareModal, setShowScreenShareModal] = useState(false);
    const [screenSources, setScreenSources] = useState([]);
    const [isLoadingScreenSources, setIsLoadingScreenSources] = useState(false);
    const [pendingScreenSharePrompt, setPendingScreenSharePrompt] = useState('');
    const [renamingChatId, setRenamingChatId] = useState(null);
    const [renameChatValue, setRenameChatValue] = useState('');
    const [renamingProject, setRenamingProject] = useState(null);
    const [renameProjectValue, setRenameProjectValue] = useState('');
    const [userName, setUserName] = useState(() => {
        const saved = localStorage.getItem('aura_user_name');
        return (!saved || saved === 'User') ? 'Rehan' : saved;
    });

    const handleCommitRenameChat = (chatId) => {
        const nextTitle = renameChatValue.trim();
        if (nextTitle) {
            setChatSessions((prev) => {
                const updated = prev.map((c) => (c.id === chatId ? { ...c, title: nextTitle } : c));
                try {
                    localStorage.setItem('aura_chat_sessions', JSON.stringify(updated));
                } catch {}
                return updated;
            });
        }
        setRenamingChatId(null);
        setRenameChatValue('');
    };

    const handleCommitRenameProject = (oldName) => {
        const nextName = renameProjectValue.trim().replace(/[^a-zA-Z0-9 _-]/g, '').trim();
        if (nextName && nextName !== oldName && oldName !== 'default' && oldName !== 'temp') {
            socket.emit('rename_project', { old_name: oldName, new_name: nextName });
            setProjectsList((prev) => prev.map((p) => (p === oldName ? nextName : p)));
            if (currentProject === oldName) setCurrentProject(nextName);
            setPinnedProjects((prev) => {
                const next = prev.map((p) => (p === oldName ? nextName : p));
                localStorage.setItem('aura_pinned_projects', JSON.stringify(next));
                return next;
            });
            setChatSessions((prev) => {
                const updated = prev.map((c) => (c.project === oldName ? { ...c, project: nextName } : c));
                try {
                    localStorage.setItem('aura_chat_sessions', JSON.stringify(updated));
                } catch {}
                return updated;
            });
        }
        setRenamingProject(null);
        setRenameProjectValue('');
    };

    const loadScreenSources = async () => {
        setIsLoadingScreenSources(true);
        try {
            if (electron && ipcRenderer.invoke) {
                const srcs = await ipcRenderer.invoke('get-screen-sources');
                if (Array.isArray(srcs) && srcs.length > 0) {
                    setScreenSources(srcs);
                    setIsLoadingScreenSources(false);
                    return;
                }
            }
            socket.emit('list_windows');
        } catch (err) {
            console.error('Failed to load screen sources:', err);
        } finally {
            setIsLoadingScreenSources(false);
        }
    };

    const openScreenSharePicker = (promptToRun = '') => {
        setPendingScreenSharePrompt(promptToRun);
        setShowScreenShareModal(true);
        loadScreenSources();
    };

    useEffect(() => {
        localStorage.setItem('aura_mascot_enabled', String(showMascot));
        if (electron && ipcRenderer.send) {
            ipcRenderer.send('set-pet-visible', showMascot);
        }
    }, [showMascot]);

    useEffect(() => {
        if (!electron || !ipcRenderer.on) return;
        const onPetAction = (_, action) => {
            if (action === 'analyze-screen') {
                openScreenSharePicker('Look at my screen and help me with what I am working on.');
            } else if (action === 'toggle-voice') {
                setIsLiveTalkEnabled((prev) => {
                    const next = !prev;
                    if (next) {
                        setIsSpeakEnabled(true);
                        isSpeakEnabledRef.current = true;
                        socket.emit('start_live_talk');
                    } else {
                        socket.emit('stop_live_talk');
                        stopSpeaking();
                    }
                    return next;
                });
            } else if (action === 'open-commands') {
                setIsCommandPaletteOpen(true);
            } else if (action === 'hide-pet') {
                setShowMascot(false);
            }
        };
        ipcRenderer.on('pet-action', onPetAction);
        return () => ipcRenderer.removeListener('pet-action', onPetAction);
    }, []);

    useEffect(() => {
        localStorage.setItem('aura_user_name', userName);
    }, [userName]);
    const [pinnedChats, setPinnedChats] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('aura_pinned_chats') || '[]');
        } catch {
            return [];
        }
    });
    const [pinnedProjects, setPinnedProjects] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('aura_pinned_projects') || '[]');
        } catch {
            return [];
        }
    });
    const [visibleProjectsCount, setVisibleProjectsCount] = useState(5);
    const [visibleChatsCount, setVisibleChatsCount] = useState(5);
    const [isPinnedCollapsed, setIsPinnedCollapsed] = useState(false);
    const [projectMenuOpen, setProjectMenuOpen] = useState(null);

    const formatRelativeTime = (ts) => {
        if (!ts) return '';
        const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (diffSec < 60) return 'now';
        const mins = Math.floor(diffSec / 60);
        if (mins < 60) return `${mins}m`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h`;
        const days = Math.floor(hrs / 24);
        return `${days}d`;
    };

    useEffect(() => {
        localStorage.setItem('aura_theme', theme);
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);

    const togglePinChat = (chatId) => {
        setPinnedChats((prev) => {
            const next = prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [chatId, ...prev];
            localStorage.setItem('aura_pinned_chats', JSON.stringify(next));
            return next;
        });
    };

    const togglePinProject = (proj) => {
        setPinnedProjects((prev) => {
            const next = prev.includes(proj) ? prev.filter((p) => p !== proj) : [proj, ...prev];
            localStorage.setItem('aura_pinned_projects', JSON.stringify(next));
            return next;
        });
    };
    const [isSpeakEnabled, setIsSpeakEnabled] = useState(false);
    const isSpeakEnabledRef = useRef(false);
    const [isLiveTalkEnabled, setIsLiveTalkEnabled] = useState(false);
    const [liveTalkStatus, setLiveTalkStatus] = useState('stopped');
    const streamingBufferRef = useRef('');
    const spokenOffsetRef = useRef(0);
    const ttsAudioRef = useRef(null);
    const ttsQueueRef = useRef([]);
    const isPlayingTtsRef = useRef(false);
    const lastSpokenReplyRef = useRef('');
    const unmuteTimerRef = useRef(null);

    const stopSpeaking = () => {
        if (unmuteTimerRef.current) {
            clearTimeout(unmuteTimerRef.current);
            unmuteTimerRef.current = null;
        }
        ttsQueueRef.current = [];
        isPlayingTtsRef.current = false;
        if (ttsAudioRef.current) {
            ttsAudioRef.current.pause();
            ttsAudioRef.current.currentTime = 0;
            ttsAudioRef.current = null;
        }
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        socket.emit('set_live_talk_muted', { muted: false });
    };

    const playNextTts = () => {
        if (isPlayingTtsRef.current) return;
        if (ttsQueueRef.current.length === 0) {
            if (unmuteTimerRef.current) clearTimeout(unmuteTimerRef.current);
            unmuteTimerRef.current = setTimeout(() => {
                socket.emit('set_live_talk_muted', { muted: false });
            }, 550);
            return;
        }
        if (unmuteTimerRef.current) {
            clearTimeout(unmuteTimerRef.current);
            unmuteTimerRef.current = null;
        }
        socket.emit('set_live_talk_muted', { muted: true });
        const nextSrc = ttsQueueRef.current.shift();
        isPlayingTtsRef.current = true;
        const audio = new Audio(nextSrc);
        ttsAudioRef.current = audio;
        const finish = () => {
            isPlayingTtsRef.current = false;
            playNextTts();
        };
        audio.onended = finish;
        audio.onerror = finish;
        audio.play().catch(finish);
    };

    const enqueueSpeakChunk = (rawChunk) => {
        if (!rawChunk) return;
        const clean = rawChunk
            .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
            .replace(/[`*_#>-]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return;
        lastSpokenReplyRef.current = (lastSpokenReplyRef.current + ' ' + clean).trim().slice(-400);
        socket.emit('set_live_talk_muted', { muted: true });
        socket.emit('speak_tts', { text: clean, voice: 'en-US-AvaMultilingualNeural' });
    };

    const speakFallback = (clean) => {
        if (!clean || typeof window === 'undefined' || !window.speechSynthesis) return;
        if (unmuteTimerRef.current) {
            clearTimeout(unmuteTimerRef.current);
            unmuteTimerRef.current = null;
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find((v) => /natural|ava|aria|google|jenny/i.test(v.name));
        if (preferred) utter.voice = preferred;
        utter.rate = 1.08;
        utter.pitch = 1.05;
        lastSpokenReplyRef.current = clean;
        utter.onstart = () => {
            socket.emit('set_live_talk_muted', { muted: true });
        };
        const finishFallback = () => {
            unmuteTimerRef.current = setTimeout(() => {
                socket.emit('set_live_talk_muted', { muted: false });
            }, 900);
        };
        utter.onend = finishFallback;
        utter.onerror = finishFallback;
        socket.emit('set_live_talk_muted', { muted: true });
        window.speechSynthesis.speak(utter);
    };

    const speakText = (rawText) => {
        if (!rawText) return;
        stopSpeaking();
        enqueueSpeakChunk(rawText);
    };
    const [accentTheme, setAccentTheme] = useState(() => localStorage.getItem('aura_accent_theme') || 'cyan');

    // Printing workflow status (for top toolbar display)
    const [slicingStatus, setSlicingStatus] = useState({ active: false, percent: 0, message: '' });
    const [activePrintStatus, setActivePrintStatus] = useState(null); // {printer, progress_percent, time_elapsed, state}
    const [printerCount, setPrinterCount] = useState(0); // Count of connected printers
    const [currentTime, setCurrentTime] = useState(new Date()); // Live clock


    // RESTORED STATE
    const [aiAudioData, setAiAudioData] = useState(new Array(64).fill(0));
    const [micAudioData, setMicAudioData] = useState(new Array(32).fill(0));
    const [fps, setFps] = useState(0);

    // Device states - microphones, speakers, webcams
    const [micDevices, setMicDevices] = useState([]);
    const [speakerDevices, setSpeakerDevices] = useState([]);
    const [webcamDevices, setWebcamDevices] = useState([]);

    // Selected device IDs - restored from localStorage
    const [selectedMicId, setSelectedMicId] = useState(() => localStorage.getItem('selectedMicId') || '');
    const [selectedSpeakerId, setSelectedSpeakerId] = useState(() => localStorage.getItem('selectedSpeakerId') || '');
    const [selectedWebcamId, setSelectedWebcamId] = useState(() => localStorage.getItem('selectedWebcamId') || '');
    const [showSettings, setShowSettings] = useState(false);
    const [currentProject, setCurrentProject] = useState('default');
    const [projectsList, setProjectsList] = useState(['default']);
    const [isCreatingProject, setIsCreatingProject] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');
    const [newProjectFolder, setNewProjectFolder] = useState('');
    const [activeChatId, setActiveChatId] = useState(() => String(Date.now()));
    const [chatSessions, setChatSessions] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('aura_chat_sessions') || '[]');
        } catch {
            return [];
        }
    });

    // Modular Mode State
    const [isModularMode, setIsModularMode] = useState(false);
    const [elementPositions, setElementPositions] = useState({
        video: { x: 40, y: 80 }, // Initial positions (approximate)
        visualizer: { x: window.innerWidth / 2, y: window.innerHeight / 2 - 150 },
        chat: { x: window.innerWidth / 2, y: window.innerHeight / 2 + 100 },
        cad: { x: Math.max(260, window.innerWidth - 230), y: Math.max(240, window.innerHeight / 2) },
        browser: { x: window.innerWidth / 2 - 300, y: window.innerHeight / 2 },
        kasa: { x: window.innerWidth / 2 + 350, y: window.innerHeight / 2 - 100 },
        printer: { x: window.innerWidth / 2 - 350, y: window.innerHeight / 2 - 100 },
        'system-monitor': { x: window.innerWidth - 220, y: 210 },
        tools: { x: window.innerWidth / 2, y: window.innerHeight - 100 } // Fixed bottom OFFSET
    });

    const [elementSizes, setElementSizes] = useState({
        visualizer: { w: 550, h: 350 },
        chat: { w: 550, h: 220 },
        tools: { w: 500, h: 80 }, // Approx
        cad: { w: 400, h: 400 },
        browser: { w: 550, h: 380 },
        video: { w: 320, h: 180 },
        kasa: { w: 300, h: 380 }, // Approx
        printer: { w: 380, h: 380 }, // Approx
        'system-monitor': { w: 320, h: 280 }
    });
    const [activeDragElement, setActiveDragElement] = useState(null);

    // Z-Index Stacking Order (last element = highest z-index)
    const [zIndexOrder, setZIndexOrder] = useState([
        'visualizer', 'chat', 'tools', 'video', 'cad', 'browser', 'kasa', 'printer', 'system-monitor'
    ]);

    // Hand Control State
    const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
    const [isPinching, setIsPinching] = useState(false);
    const [isHandTrackingEnabled, setIsHandTrackingEnabled] = useState(false); // DEFAULT OFF
    const [cursorSensitivity, setCursorSensitivity] = useState(2.0);
    const [isCameraFlipped, setIsCameraFlipped] = useState(false); // Gesture control camera flip

    // Refs for Loop Access (Avoiding Closure Staleness)
    const isHandTrackingEnabledRef = useRef(false); // DEFAULT OFF
    const cursorSensitivityRef = useRef(2.0);
    const isCameraFlippedRef = useRef(false);
    const handLandmarkerRef = useRef(null);
    const cursorTrailRef = useRef([]); // Stores last N positions for trail
    const [ripples, setRipples] = useState([]); // Visual ripples on click

    // Web Audio Context for Mic Visualization
    const audioContextRef = useRef(null);
    const analyserRef = useRef(null);
    const sourceRef = useRef(null);
    const animationFrameRef = useRef(null);

    // Video Refs
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const transmissionCanvasRef = useRef(null); // Dedicated canvas for resizing payload
    const videoIntervalRef = useRef(null);
    const lastFrameTimeRef = useRef(0);
    const frameCountRef = useRef(0);
    const lastVideoTimeRef = useRef(-1);

    // Ref to track video state for the loop (avoids closure staleness)
    const isVideoOnRef = useRef(false);
    const isModularModeRef = useRef(false);
    const elementPositionsRef = useRef(elementPositions);
    const activeDragElementRef = useRef(null);
    const lastActiveDragElementRef = useRef(null);
    const lastCursorPosRef = useRef({ x: 0, y: 0 });
    const lastWristPosRef = useRef({ x: 0, y: 0 }); // For stable fist gesture tracking

    // Smoothing and Snapping Refs
    const smoothedCursorPosRef = useRef({ x: 0, y: 0 });
    const snapStateRef = useRef({ isSnapped: false, element: null, snapPos: { x: 0, y: 0 } });

    // Mouse Drag Refs
    const dragOffsetRef = useRef({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);

    // Update refs when state changes
    useEffect(() => {
        isModularModeRef.current = isModularMode;
        elementPositionsRef.current = elementPositions;
        isHandTrackingEnabledRef.current = isHandTrackingEnabled;
        cursorSensitivityRef.current = cursorSensitivity;
        isCameraFlippedRef.current = isCameraFlipped;
        console.log("[Ref Sync] Camera flipped ref updated to:", isCameraFlipped);
    }, [isModularMode, elementPositions, isHandTrackingEnabled, cursorSensitivity, isCameraFlipped]);

    // Live Clock Update
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // Centering Logic (Startup & Resize)
    useEffect(() => {
        const centerElements = () => {
            const width = window.innerWidth;
            const height = window.innerHeight;

            // Calculate available vertical space
            // Tools is fixed at bottom ~100px space
            const toolsY = height - 100;
            // ToolsModule uses translate(-50%, -50%). So its Center Y.
            // Let's reserve bottom 140px for tools to be safe and float it nicely.
            const toolsCenterY = height - 100;

            const gap = 20;

            // Chat: Anchor is Top-Center (translate(-50%, 0)).
            // We want Chat Bottom to be above Tools Top.
            // Tools Top = toolsCenterY - (ToolsHeight/2) approx 40 = height - 140;
            const chatBottomLimit = height - 140;

            // Dynamic Height Calculation to fit screen
            // Standard Heights
            let vizH = 400;
            let chatH = 250;
            const topBarHeight = 60;

            // Total needed: TopBar + Viz + Gap + Chat + Gap + Tools (140 reserved)
            const totalNeeded = topBarHeight + vizH + gap + chatH + gap + 140;

            if (height < totalNeeded) {
                // Scale down
                const available = height - topBarHeight - 140 - (gap * 2);
                // Allocate 60% to Viz, 40% to Chat
                vizH = available * 0.6;
                chatH = available * 0.4;
            }

            // Positions
            // Visualizer (Center Anchored)
            // Top of Viz = TopBarHeight. Center = TopBarHeight + VizH/2
            const vizY = topBarHeight + (vizH / 2); // Removed buffer

            // Chat (Top Anchored)
            // Top of Chat = TopBarHeight + VizH + Gap
            const chatY = topBarHeight + vizH + gap;

            setElementSizes(prev => ({
                ...prev,
                visualizer: { w: Math.min(600, width * 0.8), h: vizH },
                chat: { w: Math.min(600, width * 0.9), h: chatH }
            }));

            setElementPositions(prev => ({
                ...prev,
                visualizer: {
                    x: width / 2,
                    y: vizY
                },
                chat: {
                    x: width / 2,
                    y: chatY
                },
                tools: {
                    x: width / 2,
                    y: toolsCenterY
                }
            }));
        };

        // Center on mount
        centerElements();

        // Center on resize
        window.addEventListener('resize', centerElements);
        return () => window.removeEventListener('resize', centerElements);
    }, []);

    // Utility: Clamp position to viewport so component stays fully visible
    const clampToViewport = (pos, size) => {
        const margin = 10;
        const topBarHeight = 60;
        const width = window.innerWidth;
        const height = window.innerHeight;

        return {
            x: Math.max(size.w / 2 + margin, Math.min(width - size.w / 2 - margin, pos.x)),
            y: Math.max(size.h / 2 + margin + topBarHeight, Math.min(height - size.h / 2 - margin, pos.y))
        };
    };

    // Utility: Get z-index for an element based on stacking order
    const getZIndex = (id) => {
        const baseZ = 30; // Above background elements
        const index = zIndexOrder.indexOf(id);
        return baseZ + (index >= 0 ? index : 0);
    };

    // Utility: Bring element to front (highest z-index)
    const bringToFront = (id) => {
        setZIndexOrder(prev => {
            const filtered = prev.filter(el => el !== id);
            return [...filtered, id]; // Move to end = highest z-index
        });
    };

    // Ref to track if model has been auto-connected (prevents duplicate connections)
    const hasAutoConnectedRef = useRef(false);

    // Auto-Connect Model on Start (Only after Auth and devices loaded)
    useEffect(() => {
        // Only auto-connect once: when socket connected, authenticated, and devices loaded
        if (isConnected && isAuthenticated && socketConnected && micDevices.length > 0 && !hasAutoConnectedRef.current) {
            hasAutoConnectedRef.current = true;

            // Trigger Kasa and Printer Discovery
            socket.emit('discover_kasa');
            socket.emit('discover_printers');

            // Connect to model with small delay for socket stability
            const timer = setTimeout(() => {
                const index = micDevices.findIndex(d => d.deviceId === selectedMicId);
                const queryDevice = micDevices.find(d => d.deviceId === selectedMicId);
                const deviceName = queryDevice ? queryDevice.label : null;
                console.log("Auto-connecting to model with device:", deviceName, "Index:", index);

                setStatus('Connecting...');
                socket.emit('start_audio', {
                    device_index: index >= 0 ? index : null,
                    device_name: deviceName,
                    muted: isMuted
                });
            }, 500);
        }
    }, [isConnected, isAuthenticated, socketConnected, micDevices, selectedMicId]);

    useEffect(() => {
        const handleStreamChunk = (data) => {
            if (data?.delta) {
                streamingBufferRef.current += data.delta;
                setStreamingText(streamingBufferRef.current);

                if (isSpeakEnabledRef.current) {
                    const full = streamingBufferRef.current;
                    const unspoken = full.slice(spokenOffsetRef.current);
                    const fenceCount = (full.match(/```/g) || []).length;
                    if (fenceCount % 2 === 0) {
                        const isFirst = spokenOffsetRef.current === 0;
                        const pattern = isFirst
                            ? /^([\s\S]*?[.!?,\n])(?:\s+|$)/
                            : /^([\s\S]*?[.!?\n])(?:\s+|$)/;
                        const minLen = isFirst ? 8 : 18;
                        const match = unspoken.match(pattern);
                        if (match && match[1].trim().length >= minLen) {
                            enqueueSpeakChunk(match[1]);
                            spokenOffsetRef.current += match[0].length;
                        }
                    }
                }
            }
            if (data?.done) {
                const finalReply = streamingBufferRef.current.trim();
                const remaining = streamingBufferRef.current.slice(spokenOffsetRef.current).trim();
                streamingBufferRef.current = '';
                spokenOffsetRef.current = 0;
                setStreamingText('');
                if (finalReply) {
                    addMessage('Aura', finalReply);
                    if (isSpeakEnabledRef.current && remaining) {
                        enqueueSpeakChunk(remaining);
                    }
                }
            }
        };
        socket.on('local_stream_chunk', handleStreamChunk);
        return () => socket.off('local_stream_chunk', handleStreamChunk);
    }, []);

    useEffect(() => {
        const handleTtsAudio = (data) => {
            if (data?.audio_b64) {
                const mime = data?.mime || 'audio/mp3';
                ttsQueueRef.current.push(`data:${mime};base64,${data.audio_b64}`);
                playNextTts();
            } else if (data?.fallback_text) {
                speakFallback(data.fallback_text);
            }
        };
        socket.on('tts_audio', handleTtsAudio);
        return () => socket.off('tts_audio', handleTtsAudio);
    }, []);

    useEffect(() => {
        const handleLiveStatus = (data) => {
            if (data?.status) {
                setLiveTalkStatus(data.status);
                if (data.status === 'stopped') setIsLiveTalkEnabled(false);
            }
        };
        const handleLiveTranscript = (data) => {
            const spoken = (data?.text || '').trim();
            if (!spoken) return;
            // Self-echo guard: ignore if transcript matches Aura's own recent spoken output
            const normSpoken = spoken.toLowerCase().replace(/[^a-z0-9 ]/g, '');
            const normLast = lastSpokenReplyRef.current.toLowerCase().replace(/[^a-z0-9 ]/g, '');
            if (normSpoken.length > 12 && normLast && (normLast.includes(normSpoken.slice(0, 24)) || normSpoken.includes(normLast.slice(0, 24)))) {
                return;
            }
            stopSpeaking();
            streamingBufferRef.current = '';
            spokenOffsetRef.current = 0;
            setStreamingText('');
            socket.emit('user_input', {
                text: spoken,
                include_screen: isScreenWatchEnabled,
                window_title: selectedWindow || null,
                history: buildHistory(),
            });
            addMessage('You', spoken);
        };
        socket.on('live_talk_status', handleLiveStatus);
        socket.on('live_user_transcript', handleLiveTranscript);
        return () => {
            socket.off('live_talk_status', handleLiveStatus);
            socket.off('live_user_transcript', handleLiveTranscript);
        };
    }, [isScreenWatchEnabled, selectedWindow, messages]);

    useEffect(() => {
        const handleGlobalKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsCommandPaletteOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    useEffect(() => {
        // Socket IO Setup
        socket.on('connect', () => {
            setStatus('Connected');
            setSocketConnected(true);
            socket.emit('get_settings');
            socket.emit('list_projects');
        });
        socket.on('disconnect', () => {
            setStatus('Disconnected');
            setSocketConnected(false);
        });
        socket.on('status', (data) => {
            addMessage('System', data.msg);
            // Update status bar based on backend messages
            if (data.msg === 'Aura Started') {
                setStatus('Model Connected');
            } else if (data.msg === 'Aura Stopped') {
                setStatus('Connected');
            }
        });
        socket.on('audio_data', (data) => {
            setAiAudioData(data.data);
        });
        socket.on('assistant_thinking', (data) => {
            setIsThinking(Boolean(data?.active));
        });
        socket.on('settings', (s) => {
            if (s?.local_llm?.model) setActiveLocalModel(s.local_llm.model);
            if (s?.default_user_name) {
                const saved = localStorage.getItem('aura_user_name');
                if (!saved || saved === 'User') {
                    setUserName(s.default_user_name);
                }
            }
        });
        socket.on('screen_preview', (data) => {
            if (data?.image) setScreenPreview(data.image);
        });
        socket.on('window_list', (data) => {
            if (Array.isArray(data?.windows)) setOpenWindows(data.windows);
        });
        socket.on('projects_list', (data) => {
            if (Array.isArray(data?.projects)) setProjectsList(data.projects);
        });
        socket.on('auth_status', (data) => {
            console.log("Auth Status:", data);
            setIsAuthenticated(data.authenticated);
            if (data.authenticated) {
                // If authenticated, hide lock screen with animation (handled by component if visible)
                // But simpler: just hide it
                // Actually, wait for animation if it WAS visible.
                // For now, let's just assume if authenticated -> hide
                // But we want the component to invoke onAnimationComplete.
                // If we are starting up (and face auth disabled), we want it FALSE immediately.
                if (!isLockScreenVisible) {
                    // Do nothing, already hidden
                }
            } else {
                // If NOT authenticated, show lock screen
                setIsLockScreenVisible(true);
            }
        });

        socket.on('settings', (settings) => {
            console.log("[Settings] Received:", settings);
            if (settings && typeof settings.face_auth_enabled !== 'undefined') {
                setFaceAuthEnabled(settings.face_auth_enabled);
                localStorage.setItem('face_auth_enabled', settings.face_auth_enabled);
            }
            if (typeof settings.camera_flipped !== 'undefined') {
                console.log("[Settings] Camera flip set to:", settings.camera_flipped);
                setIsCameraFlipped(settings.camera_flipped);
            }
        });
        socket.on('error', (data) => {
            console.error("Socket Error:", data);
            addMessage('System', `Error: ${data.msg}`);
        });
        socket.on('cad_data', (data) => {
            console.log("Received CAD Data:", data);
            setCadData(data);
            setCadThoughts(''); // Clear thoughts when generation complete
            setShowCadWindow(true); // Open window when data arrives
            // Auto-show the window if it's hidden, clamped to viewport
            if (!elementPositions.cad) {
                const size = { w: 400, h: 400 };
                const clamped = clampToViewport({ x: window.innerWidth / 2 + 150, y: window.innerHeight / 2 }, size);
                setElementPositions(prev => ({
                    ...prev,
                    cad: clamped
                }));
            }
        });
        socket.on('cad_status', (data) => {
            console.log("Received CAD Status:", data);
            // Extract retry info from extended payload
            if (data.attempt) {
                setCadRetryInfo({
                    attempt: data.attempt,
                    maxAttempts: data.max_attempts || 3,
                    error: data.error
                });
            }
            if (data.status === 'generating' || data.status === 'retrying') {
                setCadData({ format: 'loading' });
                setShowCadWindow(true);
                if (data.status === 'generating' && data.attempt === 1) {
                    setCadThoughts(''); // Clear previous thoughts for new generation
                }
                // Auto-show the window, clamped to viewport
                if (!elementPositions.cad) {
                    const size = { w: 400, h: 400 };
                    const clamped = clampToViewport({ x: window.innerWidth / 2 + 150, y: window.innerHeight / 2 }, size);
                    setElementPositions(prev => ({
                        ...prev,
                        cad: clamped
                    }));
                }
            } else if (data.status === 'failed') {
                // Keep loading state but show error
                setCadData({ format: 'loading' });
            }
        });
        socket.on('cad_thought', (data) => {
            // Append streaming thought text
            setCadThoughts(prev => prev + data.text);
        });
        socket.on('browser_frame', (data) => {
            setBrowserData(prev => ({
                image: data.image,
                logs: [...prev.logs, data.log].filter(l => l).slice(-50) // Keep last 50 logs
            }));
            setShowBrowserWindow(true);
            // Auto-show browser window if hidden, clamped to viewport
            if (!elementPositions.browser) {
                const size = { w: 550, h: 380 };
                const clamped = clampToViewport({ x: window.innerWidth / 2 - 200, y: window.innerHeight / 2 }, size);
                setElementPositions(prev => ({
                    ...prev,
                    browser: clamped
                }));
            }
        });

        // Handle streaming transcription
        socket.on('transcription', (data) => {
            setMessages(prev => {
                const lastMsg = prev[prev.length - 1];

                // If the last message is from the same sender, append the chunk
                if (lastMsg && lastMsg.sender === data.sender) {
                    // Create a NEW object instead of mutating (prevents React StrictMode duplication)
                    return [
                        ...prev.slice(0, -1),
                        {
                            ...lastMsg,
                            text: lastMsg.text + data.text
                        }
                    ];
                } else {
                    // New message block
                    return [...prev, {
                        sender: data.sender,
                        text: data.text,
                        time: new Date().toLocaleTimeString()
                    }];
                }
            });
        });

        // Handle tool confirmation requests
        socket.on('tool_confirmation_request', (data) => {
            console.log("Received Confirmation Request:", data);
            setConfirmationRequest(data);
        });

        // Handle Print Window Request (from CadWindow)
        socket.on('request_print_window', () => {
            setShowPrinterWindow(true);
            const size = { w: 380, h: 380 };
            const clamped = clampToViewport({ x: window.innerWidth / 2, y: window.innerHeight / 2 }, size);
            setElementPositions(prev => ({
                ...prev,
                printer: clamped
            }));
        });

        // Kasa Devices
        socket.on('kasa_devices', (devices) => {
            console.log("Kasa Devices:", devices);
            setKasaDevices(devices);
        });

        socket.on('kasa_update', (data) => {
            setKasaDevices(prev => prev.map(d => {
                if (d.ip === data.ip) {
                    // Update only fields that are not null/undefined
                    return {
                        ...d,
                        is_on: data.is_on !== null ? data.is_on : d.is_on,
                        brightness: data.brightness !== null ? data.brightness : d.brightness
                    };
                }
                return d;
            }));
        });

        socket.on('project_update', (data) => {
            console.log("Project Update:", data.project);
            setCurrentProject(data.project);
            addMessage('System', `Switched to project: ${data.project}`);
        });

        // Track printer count for toolbar display
        socket.on('printer_list', (list) => {
            console.log('[PRINTERS] Count:', list.length);
            setPrinterCount(list.length);
        });

        // Slicing progress for top toolbar
        socket.on('slicing_progress', (data) => {
            console.log('[SLICING] Progress:', data);
            setSlicingStatus({
                active: data.percent < 100,
                percent: data.percent,
                message: data.message
            });
        });

        // Print status for top toolbar - track active prints
        socket.on('print_status_update', (data) => {
            console.log('[PRINT STATUS]', data);
            // Only show in toolbar if actively printing
            if (data.state && data.state.toLowerCase().includes('print')) {
                setActivePrintStatus({
                    printer: data.printer,
                    progress_percent: data.progress_percent,
                    time_elapsed: data.time_elapsed,
                    state: data.state
                });
            } else if (data.state && (data.state.toLowerCase() === 'idle' || data.state.toLowerCase() === 'standby' || data.state.toLowerCase() === 'complete')) {
                // Clear if print finished or idle
                setActivePrintStatus(null);
            }
        });



        // Get All Media Devices (Microphones, Speakers, Webcams)
        navigator.mediaDevices.enumerateDevices().then(devs => {
            const audioInputs = devs.filter(d => d.kind === 'audioinput');
            const audioOutputs = devs.filter(d => d.kind === 'audiooutput');
            const videoInputs = devs.filter(d => d.kind === 'videoinput');

            setMicDevices(audioInputs);
            setSpeakerDevices(audioOutputs);
            setWebcamDevices(videoInputs);

            // Restore saved microphone or use first available
            const savedMicId = localStorage.getItem('selectedMicId');
            if (savedMicId && audioInputs.some(d => d.deviceId === savedMicId)) {
                setSelectedMicId(savedMicId);
            } else if (audioInputs.length > 0) {
                setSelectedMicId(audioInputs[0].deviceId);
            }

            // Restore saved speaker or use first available
            const savedSpeakerId = localStorage.getItem('selectedSpeakerId');
            if (savedSpeakerId && audioOutputs.some(d => d.deviceId === savedSpeakerId)) {
                setSelectedSpeakerId(savedSpeakerId);
            } else if (audioOutputs.length > 0) {
                setSelectedSpeakerId(audioOutputs[0].deviceId);
            }

            // Restore saved webcam or use first available
            const savedWebcamId = localStorage.getItem('selectedWebcamId');
            if (savedWebcamId && videoInputs.some(d => d.deviceId === savedWebcamId)) {
                setSelectedWebcamId(savedWebcamId);
            } else if (videoInputs.length > 0) {
                setSelectedWebcamId(videoInputs[0].deviceId);
            }
        });

        // Initialize Hand Landmarker
        const initHandLandmarker = async () => {
            try {
                console.log("Initializing HandLandmarker...");

                // 1. Verify Model File
                console.log("Fetching model file...");
                const response = await fetch('/hand_landmarker.task');
                if (!response.ok) {
                    throw new Error(`Failed to fetch model: ${response.status} ${response.statusText}`);
                }
                console.log("Model file found:", response.headers.get('content-type'), response.headers.get('content-length'));

                // 2. Initialize Vision
                console.log("Initializing FilesetResolver...");
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
                );
                console.log("FilesetResolver initialized.");

                // 3. Create Landmarker
                console.log("Creating HandLandmarker (GPU)...");
                handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `/hand_landmarker.task`,
                        delegate: "GPU" // Enable GPU acceleration
                    },
                    runningMode: "VIDEO",
                    numHands: 1
                });
                console.log("HandLandmarker initialized successfully!");
                addMessage('System', 'Hand Tracking Ready');

            } catch (error) {
                console.error("Failed to initialize HandLandmarker:", error);
                addMessage('System', `Hand Tracking Error: ${error.message}`);
            }
        };
        initHandLandmarker();

        return () => {
            socket.off('connect');
            socket.off('disconnect');
            socket.off('status');
            socket.off('audio_data');
            socket.off('cad_data');
            socket.off('cad_thought');
            socket.off('cad_status');
            socket.off('browser_frame');
            socket.off('transcription');
            socket.off('tool_confirmation_request');
            socket.off('kasa_devices');
            socket.off('printer_list');
            socket.off('slicing_progress');
            socket.off('print_status_update');
            socket.off('error');

            stopMicVisualizer();
            stopVideo();
        };
    }, []);

    // Initial check in case we are already connected (fix race condition)
    useEffect(() => {
        if (socket.connected) {
            setStatus('Connected');
            socket.emit('get_settings');
        }
    }, []);

    // Persist device selections to localStorage when they change
    useEffect(() => {
        if (selectedMicId) {
            localStorage.setItem('selectedMicId', selectedMicId);
            console.log('[Settings] Saved microphone:', selectedMicId);
        }
    }, [selectedMicId]);

    useEffect(() => {
        if (selectedSpeakerId) {
            localStorage.setItem('selectedSpeakerId', selectedSpeakerId);
            console.log('[Settings] Saved speaker:', selectedSpeakerId);
        }
    }, [selectedSpeakerId]);

    useEffect(() => {
        if (selectedWebcamId) {
            localStorage.setItem('selectedWebcamId', selectedWebcamId);
            console.log('[Settings] Saved webcam:', selectedWebcamId);
        }
    }, [selectedWebcamId]);

    // Start/Stop Mic Visualizer
    useEffect(() => {
        if (selectedMicId) {
            startMicVisualizer(selectedMicId);
        }
    }, [selectedMicId]);

    const startMicVisualizer = async (deviceId) => {
        stopMicVisualizer();
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: { deviceId: { exact: deviceId } }
            });

            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
            analyserRef.current = audioContextRef.current.createAnalyser();
            analyserRef.current.fftSize = 64;

            sourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
            sourceRef.current.connect(analyserRef.current);

            const updateMicData = () => {
                if (!analyserRef.current) return;
                const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
                analyserRef.current.getByteFrequencyData(dataArray);
                setMicAudioData(Array.from(dataArray));
                animationFrameRef.current = requestAnimationFrame(updateMicData);
            };

            updateMicData();
        } catch (err) {
            console.error("Error accessing microphone:", err);
        }
    };

    const stopMicVisualizer = () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        if (sourceRef.current) sourceRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
    };

    const startVideo = async () => {
        try {
            // Request 1080p resolution with selected webcam
            const constraints = {
                video: {
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                    aspectRatio: 16 / 9
                }
            };

            // Use selected webcam if available
            if (selectedWebcamId) {
                constraints.video.deviceId = { exact: selectedWebcamId };
            }

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play();
            }

            // Initialize the transmission canvas
            if (!transmissionCanvasRef.current) {
                transmissionCanvasRef.current = document.createElement('canvas');
                transmissionCanvasRef.current.width = 640;
                transmissionCanvasRef.current.height = 360;
                console.log("Initialized transmission canvas (640x360)");
            }

            setIsVideoOn(true);
            isVideoOnRef.current = true; // Update ref for loop

            console.log("Starting video loop with webcam:", selectedWebcamId || "default");
            requestAnimationFrame(predictWebcam);

        } catch (err) {
            console.error("Error accessing camera:", err);
            addMessage('System', 'Error accessing camera');
        }
    };

    const predictWebcam = () => {
        // Use ref for checking state to avoid closure staleness
        if (!videoRef.current || !canvasRef.current || !isVideoOnRef.current) {
            return;
        }

        // Check if video has valid dimensions to prevent MediaPipe crash
        if (videoRef.current.readyState < 2 || videoRef.current.videoWidth === 0 || videoRef.current.videoHeight === 0) {
            requestAnimationFrame(predictWebcam);
            return;
        }

        // 1. Draw Video to Local Display Canvas (Native Resolution)
        const ctx = canvasRef.current.getContext('2d');

        // Ensure canvas matches video dimensions
        if (canvasRef.current.width !== videoRef.current.videoWidth || canvasRef.current.height !== videoRef.current.videoHeight) {
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
        }

        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);

        // 2. Send Frame to Backend (Throttled & Resized)
        // Only send if connected
        if (isConnected) {
            // Simple throttle: every 5th frame roughly
            if (frameCountRef.current % 5 === 0) {

                // Use dedicated transmission canvas for resizing
                const transCanvas = transmissionCanvasRef.current;
                if (transCanvas) {
                    const transCtx = transCanvas.getContext('2d');
                    // Draw resized image
                    transCtx.drawImage(videoRef.current, 0, 0, transCanvas.width, transCanvas.height);

                    // Convert resized image to blob
                    transCanvas.toBlob((blob) => {
                        if (blob) {
                            socket.emit('video_frame', { image: blob });
                        }
                    }, 'image/jpeg', 0.6); // Slightly higher compression for speed
                }
            }
        }


        // 3. Hand Tracking
        let startTimeMs = performance.now();
        // Use Ref for toggle check
        if (isHandTrackingEnabledRef.current && handLandmarkerRef.current && videoRef.current.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = videoRef.current.currentTime;
            const results = handLandmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);

            // Log every 100 frames to confirm loop is running
            if (frameCountRef.current % 100 === 0) {
                console.log("Tracking loop running... Last result:", results.landmarks.length > 0 ? "Hand Found" : "No Hand");
            }

            if (results.landmarks && results.landmarks.length > 0) {
                const landmarks = results.landmarks[0];

                // Log on first detection
                if (cursorPos.x === 0 && cursorPos.y === 0) {
                    console.log("First hand detection!", landmarks);
                }

                // Index Finger Tip (8)
                const indexTip = landmarks[8];
                // Thumb Tip (4)
                const thumbTip = landmarks[4];

                // Map to Screen Coords with Sensitivity Scaling
                // Sensitivity: Map center 50% of camera to 100% of screen.
                const SENSITIVITY = cursorSensitivityRef.current;

                // Apply camera flip if enabled (horizontal mirror)
                const rawX = isCameraFlippedRef.current ? (1 - indexTip.x) : indexTip.x;

                // 1. Normalize and Scale X
                let normX = (rawX - 0.5) * SENSITIVITY + 0.5;
                // Clamp to [0, 1]
                normX = Math.max(0, Math.min(1, normX));

                // 2. Normalize and Scale Y
                let normY = (indexTip.y - 0.5) * SENSITIVITY + 0.5;
                normY = Math.max(0, Math.min(1, normY));

                const targetX = normX * window.innerWidth;
                const targetY = normY * window.innerHeight;

                // 1. Smoothing (Lerp)
                // Factor 0.2 = smooth but responsive. Lower = smoother/slower.
                const lerpFactor = 0.2;
                smoothedCursorPosRef.current.x = smoothedCursorPosRef.current.x + (targetX - smoothedCursorPosRef.current.x) * lerpFactor;
                smoothedCursorPosRef.current.y = smoothedCursorPosRef.current.y + (targetY - smoothedCursorPosRef.current.y) * lerpFactor;

                let finalX = smoothedCursorPosRef.current.x;
                let finalY = smoothedCursorPosRef.current.y;

                // 2. Snap-to-Button Logic
                const SNAP_THRESHOLD = 50; // Pixels to snap
                const UNSNAP_THRESHOLD = 100; // Pixels to unsnap (Hysteresis)

                if (snapStateRef.current.isSnapped) {
                    // Check if we should unsnap
                    const dist = Math.sqrt(
                        Math.pow(finalX - snapStateRef.current.snapPos.x, 2) +
                        Math.pow(finalY - snapStateRef.current.snapPos.y, 2)
                    );

                    if (dist > UNSNAP_THRESHOLD) {
                        // REMOVE HIGHLIGHT
                        if (snapStateRef.current.element) {
                            snapStateRef.current.element.classList.remove('snap-highlight');
                            snapStateRef.current.element.style.boxShadow = '';
                            snapStateRef.current.element.style.backgroundColor = '';
                            snapStateRef.current.element.style.borderColor = '';
                        }

                        snapStateRef.current = { isSnapped: false, element: null, snapPos: { x: 0, y: 0 } };
                    } else {
                        // Stay snapped
                        finalX = snapStateRef.current.snapPos.x;
                        finalY = snapStateRef.current.snapPos.y;
                    }
                } else {
                    // Check if we should snap
                    // Find all interactive elements
                    const targets = Array.from(document.querySelectorAll('button, input, select, .draggable'));
                    let closest = null;
                    let minDist = Infinity;

                    for (const el of targets) {
                        const rect = el.getBoundingClientRect();
                        const centerX = rect.left + rect.width / 2;
                        const centerY = rect.top + rect.height / 2;
                        const dist = Math.sqrt(Math.pow(finalX - centerX, 2) + Math.pow(finalY - centerY, 2));

                        if (dist < minDist) {
                            minDist = dist;
                            closest = { el, centerX, centerY };
                        }
                    }

                    if (closest && minDist < SNAP_THRESHOLD) {
                        snapStateRef.current = {
                            isSnapped: true,
                            element: closest.el,
                            snapPos: { x: closest.centerX, y: closest.centerY }
                        };
                        finalX = closest.centerX;
                        finalY = closest.centerY;

                        // SNAP HIGHLIGHT Logic
                        closest.el.classList.add('snap-highlight');
                        // Add some inline style for the glow if class isn't enough (using imperative for speed)
                        closest.el.style.boxShadow = '0 0 20px rgba(34, 211, 238, 0.6)';
                        closest.el.style.backgroundColor = 'rgba(6, 182, 212, 0.2)';
                        closest.el.style.borderColor = 'rgba(34, 211, 238, 1)';
                    }
                }

                // Update Cursor Loop
                setCursorPos({ x: finalX, y: finalY });

                // Trail Logic: Removed per user request

                // Pinch Detection (Distance between Index and Thumb)
                const distance = Math.sqrt(
                    Math.pow(indexTip.x - thumbTip.x, 2) + Math.pow(indexTip.y - thumbTip.y, 2)
                );

                const isPinchNow = distance < 0.05; // Threshold
                if (isPinchNow && !isPinching) {
                    // Click Triggered
                    console.log("Click triggered at", finalX, finalY);

                    // Ripple Effect: Removed per user request

                    const el = document.elementFromPoint(finalX, finalY);
                    if (el) {
                        // Find closest clickable element (button, input, etc.)
                        const clickable = el.closest('button, input, a, [role="button"]');
                        if (clickable && typeof clickable.click === 'function') {
                            clickable.click();
                        } else if (typeof el.click === 'function') {
                            el.click();
                        }
                    }
                }
                setIsPinching(isPinchNow);

                // Fist Detection for Gesture-Based Dragging (Popup Windows Only)
                // Detects if all fingers are folded (tips closer to wrist than MCPs)
                const isFingerFolded = (tipIdx, mcpIdx) => {
                    const tip = landmarks[tipIdx];
                    const mcp = landmarks[mcpIdx];
                    const wrist = landmarks[0];
                    const distTip = Math.sqrt(Math.pow(tip.x - wrist.x, 2) + Math.pow(tip.y - wrist.y, 2));
                    const distMcp = Math.sqrt(Math.pow(mcp.x - wrist.x, 2) + Math.pow(mcp.y - wrist.y, 2));
                    return distTip < distMcp; // Folded if tip is closer
                };

                const isFist = isFingerFolded(8, 5) && isFingerFolded(12, 9) && isFingerFolded(16, 13) && isFingerFolded(20, 17);

                // Get wrist position in screen coordinates (stable reference for fist gesture)
                const wrist = landmarks[0];
                const wristRawX = isCameraFlippedRef.current ? (1 - wrist.x) : wrist.x;
                const wristNormX = Math.max(0, Math.min(1, (wristRawX - 0.5) * SENSITIVITY + 0.5));
                const wristNormY = Math.max(0, Math.min(1, (wrist.y - 0.5) * SENSITIVITY + 0.5));
                const wristScreenX = wristNormX * window.innerWidth;
                const wristScreenY = wristNormY * window.innerHeight;

                if (isFist) {
                    if (!activeDragElementRef.current) {
                        // Only check popup windows (draggable elements)
                        const draggableElements = ['cad', 'browser', 'kasa', 'printer'];

                        for (const id of draggableElements) {
                            const el = document.getElementById(id);
                            if (el) {
                                const rect = el.getBoundingClientRect();
                                // Use the cursor position from before fist was made for hit detection
                                if (finalX >= rect.left && finalX <= rect.right && finalY >= rect.top && finalY <= rect.bottom) {
                                    activeDragElementRef.current = id;
                                    bringToFront(id);
                                    // Lock the initial wrist position when starting drag
                                    lastWristPosRef.current = { x: wristScreenX, y: wristScreenY };
                                    break;
                                }
                            }
                        }
                    }

                    if (activeDragElementRef.current) {
                        // Use WRIST movement (not index finger) for stable dragging
                        // The wrist doesn't move when making a fist
                        const dx = wristScreenX - lastWristPosRef.current.x;
                        const dy = wristScreenY - lastWristPosRef.current.y;

                        // Update position only if there's actual movement
                        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
                            updateElementPosition(activeDragElementRef.current, dx, dy);
                        }

                        // Update last wrist position
                        lastWristPosRef.current = { x: wristScreenX, y: wristScreenY };
                    }
                } else {
                    activeDragElementRef.current = null;
                }

                // Sync state for visual feedback (only on change)
                if (activeDragElementRef.current !== lastActiveDragElementRef.current) {
                    setActiveDragElement(activeDragElementRef.current);
                    lastActiveDragElementRef.current = activeDragElementRef.current;
                }

                lastCursorPosRef.current = { x: finalX, y: finalY };

                // Draw Skeleton
                drawSkeleton(ctx, landmarks);
            }

        }

        // 4. FPS Calculation
        const now = performance.now();
        frameCountRef.current++;
        if (now - lastFrameTimeRef.current >= 1000) {
            setFps(frameCountRef.current);
            frameCountRef.current = 0;
            lastFrameTimeRef.current = now;
        }

        if (isVideoOnRef.current) {
            requestAnimationFrame(predictWebcam);
        }
    };

    const drawSkeleton = (ctx, landmarks) => {
        ctx.strokeStyle = '#00FFFF';
        ctx.lineWidth = 2;

        // Connections
        const connections = HandLandmarker.HAND_CONNECTIONS;
        for (const connection of connections) {
            const start = landmarks[connection.start];
            const end = landmarks[connection.end];
            ctx.beginPath();
            ctx.moveTo(start.x * canvasRef.current.width, start.y * canvasRef.current.height);
            ctx.lineTo(end.x * canvasRef.current.width, end.y * canvasRef.current.height);
            ctx.stroke();
        }
    };

    const stopVideo = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        setIsVideoOn(false);
        isVideoOnRef.current = false; // Update ref
        setFps(0);
    };

    const toggleVideo = () => {
        if (isVideoOn) {
            stopVideo();
        } else {
            startVideo();
        }
    };

    const addMessage = (sender, text, extra = {}) => {
        setMessages(prev => [...prev, { sender, text, time: new Date().toLocaleTimeString(), ...extra }]);
    };

    const togglePower = () => {
        if (isConnected) {
            socket.emit('stop_audio');
            setIsConnected(false);
            setIsMuted(false); // Reset mute state
        } else {
            const index = micDevices.findIndex(d => d.deviceId === selectedMicId);
            socket.emit('start_audio', { device_index: index >= 0 ? index : null });
            setIsConnected(true);
            setIsMuted(false); // Start unmuted
        }
    };

    const toggleMute = () => {
        if (!isConnected) return; // Can't mute if not connected

        if (isMuted) {
            socket.emit('resume_audio');
            setIsMuted(false);
        } else {
            socket.emit('pause_audio');
            setIsMuted(true);
        }
    };

    const buildHistory = () =>
        messages
            .filter((m) => m.sender !== 'System' && m.text)
            .slice(-12)
            .map((m) => ({
                role: m.sender === 'You' || m.sender === 'User' ? 'user' : 'assistant',
                content: m.text,
            }));

    const handleSend = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && (inputValue.trim() || attachments.length > 0)) {
            const promptText = inputValue.trim() || `Please analyze the attached file(s): ${attachments.map(a => a.name).join(', ')}`;
            streamingBufferRef.current = '';
            setStreamingText('');
            socket.emit('user_input', {
                text: promptText,
                model: activeLocalModel !== 'auto' ? activeLocalModel : undefined,
                include_screen: isScreenWatchEnabled,
                web_search: isWebSearchEnabled,
                active_skill: activeSkill || undefined,
                window_title: selectedWindow || null,
                attachments: attachments,
                history: buildHistory(),
            });
            const imageUrls = attachments
                .filter((a) => a.type?.startsWith('image/') && a.data_b64)
                .map((a) => `data:${a.type};base64,${a.data_b64}`);
            const nonImages = attachments.filter((a) => !a.type?.startsWith('image/'));
            const label = nonImages.length > 0
                ? `${promptText}\n[${nonImages.map(a => a.name).join(', ')}]`
                : promptText;
            addMessage('You', label, imageUrls.length > 0 ? { images: imageUrls } : {});
            setInputValue('');
            setAttachments([]);
        }
    };

    const handleRegenerate = () => {
        const visible = messages.filter((m) => m.sender !== 'System');
        const lastUser = [...visible].reverse().find((m) => m.sender === 'You' || m.sender === 'User');
        if (!lastUser) return;
        streamingBufferRef.current = '';
        setStreamingText('');
        socket.emit('user_input', {
            text: lastUser.text,
            model: activeLocalModel !== 'auto' ? activeLocalModel : undefined,
            include_screen: isScreenWatchEnabled,
            web_search: isWebSearchEnabled,
            active_skill: activeSkill || undefined,
            window_title: selectedWindow || null,
            history: buildHistory().slice(0, -1),
        });
    };

    const handleMinimize = () => ipcRenderer.send('window-minimize');
    const handleMaximize = () => ipcRenderer.send('window-maximize');

    // Close Application - memory is now actively saved to project, no prompt needed
    const handleCloseRequest = () => {
        // Emit shutdown signal to backend for graceful shutdown
        // Use volatile emit with timeout fallback to ensure window closes even if server is unresponsive
        const closeWindow = () => ipcRenderer.send('window-close');

        if (socket.connected) {
            console.log('[APP] Sending shutdown signal to backend...');
            socket.emit('shutdown', {}, (ack) => {
                // This callback may not be called if server uses os._exit
                console.log('[APP] Shutdown acknowledged');
                closeWindow();
            });
            // Fallback: close after 500ms if ack doesn't come back
            setTimeout(closeWindow, 500);
        } else {
            // Socket not connected, just close
            closeWindow();
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const textContent = event.target.result;
                // Just send the text content directly
                if (typeof textContent === 'string' && textContent.length > 0) {
                    socket.emit('upload_memory', { memory: textContent });
                    addMessage('System', 'Uploading memory...');
                } else {
                    addMessage('System', 'Empty or invalid memory file');
                }
            } catch (err) {
                console.error("Error reading file:", err);
                addMessage('System', 'Error reading memory file');
            }
        };
        reader.readAsText(file);
    };

    // handleCancelClose removed - no longer using memory prompt

    const handleConfirmTool = () => {
        if (confirmationRequest) {
            socket.emit('confirm_tool', { id: confirmationRequest.id, confirmed: true });
            setConfirmationRequest(null);
        }
    };

    const handleDenyTool = () => {
        if (confirmationRequest) {
            socket.emit('confirm_tool', { id: confirmationRequest.id, confirmed: false });
            setConfirmationRequest(null);
        }
    };

    // Updated Bounds Checking Logic
    const updateElementPosition = (id, dx, dy) => {
        setElementPositions(prev => {
            const currentPos = prev[id];
            const size = elementSizes[id] || { w: 100, h: 100 }; // Fallback
            let newX = currentPos.x + dx;
            let newY = currentPos.y + dy;

            // Bounds Logic
            // Depends on anchor point.
            // Visualizer, Tools, Cad, Browser, Kasa: translate(-50%, -50%) -> Center Anchor
            // Chat: translate(-50%, 0) -> Top-Center Anchor
            // Video: Top-Left Anchor (default div)

            const width = window.innerWidth;
            const height = window.innerHeight;
            const margin = 0; // Strict bounds

            if (id === 'chat') {
                // Anchor: Top-Center (x is center, y is top)
                // X Bounds: size.w/2 <= x <= width - size.w/2
                newX = Math.max(size.w / 2 + margin, Math.min(width - size.w / 2 - margin, newX));
                // Y Bounds: 0 <= y <= height - size.h
                newY = Math.max(margin, Math.min(height - size.h - margin, newY));

            } else if (id === 'video') {
                // Anchor: Top-Left
                newX = Math.max(margin, Math.min(width - size.w - margin, newX));
                newY = Math.max(margin, Math.min(height - size.h - margin, newY));

            } else {
                // Anchor: Center
                newX = Math.max(size.w / 2 + margin, Math.min(width - size.w / 2 - margin, newX));
                newY = Math.max(size.h / 2 + margin, Math.min(height - size.h / 2 - margin, newY));
            }

            return {
                ...prev,
                [id]: {
                    x: newX,
                    y: newY
                }
            };
        });
    };

    // --- MOUSE DRAG HANDLERS ---
    const handleMouseDown = (e, id) => {
        console.log(`[MouseDrag] MouseDown on ${id}`, { target: e.target.tagName });

        // Fixed elements that should never be draggable (even in modular mode)
        const fixedElements = ['visualizer', 'chat', 'video', 'tools'];
        if (fixedElements.includes(id)) {
            console.log(`[MouseDrag] ${id} is a fixed element, not draggable`);
            return;
        }

        // Bring clicked element to front (z-index)
        bringToFront(id);

        // Prevent dragging if interacting with inputs, buttons, or canvas (for 3D controls)
        const tagName = e.target.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'button' || tagName === 'textarea' || tagName === 'canvas' || e.target.closest('button')) {
            console.log("[MouseDrag] Interaction blocked by interactive element");
            return;
        }

        // Check if clicking on a drag handle section (data-drag-handle attribute)
        const isDragHandle = e.target.closest('[data-drag-handle]');
        if (!isDragHandle && !isModularModeRef.current) {
            // If not clicking a drag handle and modular mode is off, don't drag
            // This allows popup windows to have dedicated drag areas
            console.log("[MouseDrag] Not a drag handle and modular mode off");
            return;
        }

        const elPos = elementPositions[id];
        if (!elPos) return;

        // Calculate offset based on anchor point
        // Most are Center Anchored (x, y is center)
        // Chat is Top-Center Anchored (x is center, y is top)
        // Video is Top-Left Anchored (x is left, y is top)

        // We want: MousePos = ElementPos + Offset
        // So: Offset = MousePos - ElementPos
        dragOffsetRef.current = {
            x: e.clientX - elPos.x,
            y: e.clientY - elPos.y
        };

        setActiveDragElement(id);
        activeDragElementRef.current = id;
        isDraggingRef.current = true;

        window.addEventListener('mousemove', handleMouseDrag);
        window.addEventListener('mouseup', handleMouseUp);
    };

    const handleMouseDrag = (e) => {
        if (!isDraggingRef.current || !activeDragElementRef.current) return;

        const id = activeDragElementRef.current;
        const currentPos = elementPositionsRef.current[id];
        if (!currentPos) return;

        // Target Position = MousePos - Offset
        // But we want delta for updateElementPosition??
        // actually updateElementPosition takes dx, dy.
        // Let's just set the position directly or calculate delta.
        // Since updateElementPosition has bounds logic, let's use it, but we need delta from PREVIOUS position?
        // OR we can refactor updateElementPosition to take absolute.
        // Let's stick to calculating new position and manually updating state with bounds logic inside a setter.

        // Actually, updateElementPosition uses setElementPositions(prev => ...).
        // Let's duplicate bounds logic for mouse drag to be precise or reuse.
        // reusing updateElementPosition requires calculating dx/dy from *current state* which might be lagging in the closure?
        // No, functional update is fine.

        // But for smooth mouse drag, absolute position is better.
        const rawNewX = e.clientX - dragOffsetRef.current.x;
        const rawNewY = e.clientY - dragOffsetRef.current.y;

        setElementPositions(prev => {
            const size = elementSizes[id] || { w: 100, h: 100 }; // Fallback
            let newX = rawNewX;
            let newY = rawNewY;

            const width = window.innerWidth;
            const height = window.innerHeight;
            const margin = 0;

            if (id === 'chat') {
                newX = Math.max(size.w / 2 + margin, Math.min(width - size.w / 2 - margin, newX));
                newY = Math.max(margin, Math.min(height - size.h - margin, newY));
            } else if (id === 'video') {
                newX = Math.max(margin, Math.min(width - size.w - margin, newX));
                newY = Math.max(margin, Math.min(height - size.h - margin, newY));
            } else {
                newX = Math.max(size.w / 2 + margin, Math.min(width - size.w / 2 - margin, newX));
                newY = Math.max(size.h / 2 + margin, Math.min(height - size.h / 2 - margin, newY));
            }

            return {
                ...prev,
                [id]: { x: newX, y: newY }
            };
        });
    };

    const handleMouseUp = () => {
        isDraggingRef.current = false;
        setActiveDragElement(null);
        activeDragElementRef.current = null;
        window.removeEventListener('mousemove', handleMouseDrag);
        window.removeEventListener('mouseup', handleMouseUp);
    };

    // Calculate Average Audio Amplitude for Background Pulse
    const audioAmp = aiAudioData.reduce((a, b) => a + b, 0) / aiAudioData.length / 255;

    const toggleKasaWindow = () => {
        if (!showKasaWindow) {
            // Maybe trigger discover instantly?
            if (kasaDevices.length === 0) socket.emit('discover_kasa');
        }
        setShowKasaWindow(!showKasaWindow);
    };

    const togglePrinterWindow = () => {
        setShowPrinterWindow(!showPrinterWindow);
    };



    useEffect(() => {
        const visible = messages.filter((m) => m.sender !== 'System');
        if (visible.length === 0) return;
        const firstUser = visible.find((m) => m.sender === 'You' || m.sender === 'User');
        const title = (firstUser?.text || visible[0].text || 'New chat').split('\n')[0].slice(0, 32);
        setChatSessions((prev) => {
            const others = prev.filter((c) => c.id !== activeChatId);
            const updated = [{ id: activeChatId, title, project: currentProject, messages: visible, updatedAt: Date.now() }, ...others].slice(0, 20);
            try {
                localStorage.setItem('aura_chat_sessions', JSON.stringify(updated));
            } catch {
                // ignore storage quota errors
            }
            return updated;
        });
    }, [messages, activeChatId, currentProject]);

    const startNewChat = () => {
        setMessages([]);
        setActiveChatId(String(Date.now()));
        setIsVoiceMode(false);
    };

    const handleAddProjectWithFolderPicker = async () => {
        if (electron && ipcRenderer.invoke) {
            try {
                const picked = await ipcRenderer.invoke('select-folder');
                if (picked) {
                    const parts = picked.split(/[\\/]/).filter(Boolean);
                    const folderName = parts[parts.length - 1] || 'project';
                    socket.emit('create_project', { name: folderName, folder_path: picked });
                    setCurrentProject(folderName);
                    return;
                }
            } catch (err) {
                console.error('Folder select failed:', err);
            }
        }
        setIsCreatingProject((v) => !v);
    };

    const handlePickProjectFolder = async () => {
        try {
            const picked = await ipcRenderer.invoke('select-folder');
            if (picked) {
                setNewProjectFolder(picked);
                if (!newProjectName.trim()) {
                    const parts = picked.split(/[\\/]/).filter(Boolean);
                    if (parts.length > 0) setNewProjectName(parts[parts.length - 1]);
                }
            }
        } catch (err) {
            console.error('Folder select failed:', err);
        }
    };

    const handleCreateProject = () => {
        const trimmed = newProjectName.trim();
        if (!trimmed && !newProjectFolder.trim()) {
            setIsCreatingProject(false);
            return;
        }
        const finalName = trimmed || newProjectFolder.split(/[\\/]/).filter(Boolean).pop() || 'project';
        socket.emit('create_project', { name: finalName, folder_path: newProjectFolder.trim() || null });
        setCurrentProject(finalName);
        setNewProjectName('');
        setNewProjectFolder('');
        setIsCreatingProject(false);
    };

    const handleDeleteProject = (proj) => {
        if (proj === 'default' || proj === 'temp') return;
        socket.emit('delete_project', { name: proj });
        setPinnedProjects((prev) => {
            const next = prev.filter((p) => p !== proj);
            localStorage.setItem('aura_pinned_projects', JSON.stringify(next));
            return next;
        });
        if (currentProject === proj) setCurrentProject('default');
    };

    useEffect(() => {
        socket.emit('local_llm_status', {});
        socket.emit('list_skills', {});
        const handleModelList = (res) => {
            if (res?.ok && Array.isArray(res.models) && res.models.length > 0) {
                setAvailableModels(res.models);
            }
        };
        const handleSkillsList = (res) => {
            if (Array.isArray(res?.skills)) {
                setAvailableSkills(res.skills);
            }
        };
        socket.on('local_llm_status', handleModelList);
        socket.on('skills_list', handleSkillsList);
        return () => {
            socket.off('local_llm_status', handleModelList);
            socket.off('skills_list', handleSkillsList);
        };
    }, []);

    return (
        <div className={`h-screen w-screen font-sans overflow-hidden flex flex-col relative selection:bg-sky-600 selection:text-white ${theme === 'dark' ? 'dark bg-[#141416] text-zinc-100' : 'bg-white text-zinc-900'}`}>

            {/* --- PREMIUM UI LAYER --- */}

            {/* --- PREMIUM UI LAYER --- */}

            {/* --- PREMIUM UI LAYER --- */}

            {/* Logic: Show AuthLock if we are NOT authenticated AND (Lock Screen is visible OR Auth is Enabled) 
                Actually, simpler: isLockScreenVisible is the source of truth for visibility.
                We set isLockScreenVisible = true via socket if auth is required.
             */}

            {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

            {isLockScreenVisible && (
                <AuthLock
                    socket={socket}
                    onAuthenticated={() => setIsAuthenticated(true)}
                    onAnimationComplete={() => setIsLockScreenVisible(false)}
                />
            )}

            {/* --- PREMIUM UI LAYER --- */}

            {/* Hand Cursor - Only show if tracking is enabled */}
            {isVideoOn && isHandTrackingEnabled && (
                <div
                    className={`fixed w-6 h-6 border-2 rounded-full pointer-events-none z-[100] transition-transform duration-75 ${isPinching ? 'bg-cyan-400 border-cyan-400 scale-75 shadow-[0_0_15px_rgba(34,211,238,0.8)]' : 'border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.3)]'}`}
                    style={{
                        left: cursorPos.x,
                        top: cursorPos.y,
                        transform: 'translate(-50%, -50%)'
                    }}
                >
                    {/* Center Dot for precision */}
                    <div className="absolute top-1/2 left-1/2 w-1 h-1 bg-white rounded-full -translate-x-1/2 -translate-y-1/2" />
                </div>
            )}

            {/* ElevenAgents-Style Light/Dark SaaS Workspace */}
            <div className={`flex w-full h-screen overflow-hidden ${theme === 'dark' ? 'bg-[#141416] text-zinc-100' : 'bg-white text-zinc-900'}`}>
                {/* Left Sidebar (Dribbble Preline Style) */}
                {!isCompactMode && (
                <aside className={`w-60 shrink-0 border-r flex flex-col justify-between py-3 px-2.5 select-none z-40 overflow-hidden ${theme === 'dark' ? 'bg-[#18181b] border-zinc-800' : 'bg-[#F9FAFB] border-zinc-200/80'}`}>
                    <div className="flex flex-col gap-3 min-h-0 flex-1 overflow-y-auto scrollbar-hide">
                        <div className="flex items-center justify-between px-2 pt-0.5 shrink-0">
                            <div className="flex items-center gap-2">
                                <AuraLogo size={28} />
                                <span className="font-display font-bold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">Aura</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCompactMode(true)}
                                title="Collapse Sidebar"
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors"
                            >
                                <PanelLeftClose size={15} />
                            </button>
                        </div>

                        {/* Primary Dribbble-Style Nav */}
                        <div className="space-y-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={startNewChat}
                                className="relative w-full flex items-center gap-2.5 pl-3.5 pr-3 py-2 rounded-xl bg-sky-50/90 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 text-xs font-medium transition-colors"
                            >
                                <span className="absolute left-1 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-sky-600" />
                                <Plus size={15} />
                                <span>New chat</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsCommandPaletteOpen(true)}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-xs font-medium transition-colors"
                            >
                                <Search size={14} className="text-zinc-500 dark:text-zinc-400" />
                                <span>Search chats</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowCadWindow(!showCadWindow)}
                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${showCadWindow ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-white' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'}`}
                            >
                                <Sparkles size={14} className="text-zinc-500 dark:text-zinc-400" />
                                <span>Studio</span>
                            </button>
                        </div>

                        {/* Pinned Section (Hidden unless at least 1 chat or project is pinned) */}
                        {(pinnedProjects.some((p) => projectsList.includes(p)) || pinnedChats.some((id) => chatSessions.some((c) => c.id === id))) && (
                            <div className="shrink-0 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setIsPinnedCollapsed((v) => !v)}
                                    className="w-full flex items-center gap-1 px-3 mb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300"
                                >
                                    <span>Pinned</span>
                                    <ChevronRight size={11} className={`transition-transform ${isPinnedCollapsed ? '' : 'rotate-90'}`} />
                                </button>
                                {!isPinnedCollapsed && (
                                    <div className="space-y-0.5">
                                        {projectsList.filter((p) => pinnedProjects.includes(p)).map((proj) => (
                                            <div
                                                key={`pin-proj-${proj}`}
                                                className={`group flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${currentProject === proj ? 'bg-zinc-200/70 dark:bg-zinc-800 font-medium text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                                                onClick={() => {
                                                    socket.emit('switch_project', { name: proj });
                                                    setCurrentProject(proj);
                                                }}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Folder size={13} className="shrink-0 text-sky-500" />
                                                    <span className="truncate">{proj}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); togglePinProject(proj); }}
                                                    className="text-sky-600 hover:text-zinc-500 p-0.5 shrink-0"
                                                    title="Unpin project"
                                                >
                                                    <Pin size={11} />
                                                </button>
                                            </div>
                                        ))}
                                        {chatSessions.filter((c) => pinnedChats.includes(c.id)).map((chat) => (
                                            <div
                                                key={`pin-chat-${chat.id}`}
                                                className={`group flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${chat.id === activeChatId && messages.length > 0 ? 'bg-zinc-200/70 dark:bg-zinc-800 font-medium text-zinc-900 dark:text-white' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                                                onClick={() => {
                                                    streamingBufferRef.current = '';
                                                    spokenOffsetRef.current = 0;
                                                    setStreamingText('');
                                                    setIsThinking(false);
                                                    setActiveChatId(chat.id);
                                                    setMessages(Array.isArray(chat.messages) ? chat.messages : []);
                                                    setIsVoiceMode(false);
                                                }}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <MessageSquare size={12} className="shrink-0 text-sky-500" />
                                                    <span className="truncate">{chat.title}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); togglePinChat(chat.id); }}
                                                    className="text-sky-600 hover:text-zinc-500 p-0.5 shrink-0"
                                                    title="Unpin chat"
                                                >
                                                    <Pin size={11} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Projects Section (Clean ChatGPT-style list: 5 + Show More) */}
                        <div className="shrink-0 pt-1">
                            <div className="flex items-center justify-between px-3 mb-1">
                                <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">Projects</span>
                                <button
                                    type="button"
                                    onClick={handleAddProjectWithFolderPicker}
                                    title="New Project from Folder"
                                    className="p-0.5 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                                >
                                    <Plus size={12} />
                                </button>
                            </div>
                            {isCreatingProject && (
                                <div className="px-2 mb-2 space-y-1.5">
                                    <div className="flex gap-1">
                                        <input
                                            type="text"
                                            value={newProjectName}
                                            onChange={(e) => setNewProjectName(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
                                            placeholder="Project name..."
                                            autoFocus
                                            className="flex-1 min-w-0 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-800 dark:text-zinc-100 focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={handlePickProjectFolder}
                                            title="Select Folder"
                                            className="px-2 py-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] shrink-0"
                                        >
                                            <Folder size={12} />
                                        </button>
                                    </div>
                                    {newProjectFolder && (
                                        <div className="text-[10px] text-sky-600 dark:text-sky-400 truncate px-0.5" title={newProjectFolder}>
                                            {newProjectFolder}
                                        </div>
                                    )}
                                    <div className="flex justify-end gap-1">
                                        <button
                                            type="button"
                                            onClick={() => { setIsCreatingProject(false); setNewProjectName(''); setNewProjectFolder(''); }}
                                            className="px-2 py-0.5 rounded text-[11px] text-zinc-500 hover:text-zinc-800"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCreateProject}
                                            className="px-2.5 py-0.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-medium"
                                        >
                                            Create
                                        </button>
                                    </div>
                                </div>
                            )}
                            {(() => {
                                const unpinnedProjects = projectsList.filter((p) => !pinnedProjects.includes(p));
                                const visibleProjects = unpinnedProjects.slice(0, visibleProjectsCount);
                                return (
                                    <div className="space-y-0.5">
                                        {visibleProjects.map((proj) => (
                                            <div key={proj} className="relative">
                                                <div
                                                    className={`group flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${currentProject === proj ? 'bg-zinc-200/75 dark:bg-zinc-800 font-medium text-zinc-900 dark:text-white' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                                                    onClick={() => {
                                                        socket.emit('switch_project', { name: proj });
                                                        setCurrentProject(proj);
                                                        setProjectMenuOpen(null);
                                                    }}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <Folder size={13} className="shrink-0 text-zinc-400" />
                                                        {renamingProject === proj ? (
                                                            <input
                                                                type="text"
                                                                value={renameProjectValue}
                                                                onChange={(e) => setRenameProjectValue(e.target.value)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleCommitRenameProject(proj);
                                                                    if (e.key === 'Escape') setRenamingProject(null);
                                                                }}
                                                                onBlur={() => handleCommitRenameProject(proj)}
                                                                autoFocus
                                                                className="w-full min-w-0 bg-white dark:bg-zinc-900 border border-sky-400 rounded px-1.5 py-0.5 text-xs text-zinc-900 dark:text-white focus:outline-none"
                                                            />
                                                        ) : (
                                                            <span className="truncate">{proj}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-0.5 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setProjectMenuOpen(projectMenuOpen === proj ? null : proj);
                                                            }}
                                                            className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-800 dark:hover:text-white p-0.5 rounded"
                                                            title="Project options"
                                                        >
                                                            <MoreVertical size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                socket.emit('switch_project', { name: proj });
                                                                setCurrentProject(proj);
                                                                startNewChat();
                                                            }}
                                                            className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-sky-600 p-0.5 rounded"
                                                            title={`New chat in ${proj}`}
                                                        >
                                                            <Plus size={12} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {projectMenuOpen === proj && (
                                                    <div className="absolute right-2 top-8 z-50 w-36 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-lg p-1 text-xs">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                togglePinProject(proj);
                                                                setProjectMenuOpen(null);
                                                            }}
                                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-left"
                                                        >
                                                            <Pin size={11} />
                                                            <span>{pinnedProjects.includes(proj) ? 'Unpin' : 'Pin project'}</span>
                                                        </button>
                                                        {proj !== 'default' && proj !== 'temp' && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setRenamingProject(proj);
                                                                        setRenameProjectValue(proj);
                                                                        setProjectMenuOpen(null);
                                                                    }}
                                                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-left"
                                                                >
                                                                    <Pencil size={11} />
                                                                    <span>Rename</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDeleteProject(proj);
                                                                        setProjectMenuOpen(null);
                                                                    }}
                                                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 text-left"
                                                                >
                                                                    <Trash2 size={11} />
                                                                    <span>Delete</span>
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        {unpinnedProjects.length > visibleProjectsCount && (
                                            <button
                                                type="button"
                                                onClick={() => setVisibleProjectsCount((c) => c + 5)}
                                                className="w-full text-left px-3 py-1 text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
                                            >
                                                Show {unpinnedProjects.length - visibleProjectsCount} More
                                            </button>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        {/* Separate Recents Section (Individual Chats: 5 + Show More) */}
                        {chatSessions.some((c) => !pinnedChats.includes(c.id)) && (() => {
                            const unpinnedChats = chatSessions.filter((c) => !pinnedChats.includes(c.id));
                            const visibleChats = unpinnedChats.slice(0, visibleChatsCount);
                            return (
                                <div className="shrink-0 pt-1">
                                    <div className="px-3 mb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">Recents</div>
                                    <div className="space-y-0.5">
                                        {visibleChats.map((chat) => (
                                            <div
                                                key={chat.id}
                                                className={`group flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${chat.id === activeChatId && messages.length > 0 ? 'bg-zinc-200/70 dark:bg-zinc-800 font-medium text-zinc-900 dark:text-white' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                                                onClick={() => {
                                                    if (chat.project && chat.project !== currentProject) {
                                                        socket.emit('switch_project', { name: chat.project });
                                                        setCurrentProject(chat.project);
                                                    }
                                                    streamingBufferRef.current = '';
                                                    spokenOffsetRef.current = 0;
                                                    setStreamingText('');
                                                    setIsThinking(false);
                                                    setActiveChatId(chat.id);
                                                    setMessages(Array.isArray(chat.messages) ? chat.messages : []);
                                                    setIsVoiceMode(false);
                                                }}
                                            >
                                                <div className="min-w-0 flex items-center gap-1.5 flex-1">
                                                    {renamingChatId === chat.id ? (
                                                        <input
                                                            type="text"
                                                            value={renameChatValue}
                                                            onChange={(e) => setRenameChatValue(e.target.value)}
                                                            onClick={(e) => e.stopPropagation()}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') handleCommitRenameChat(chat.id);
                                                                if (e.key === 'Escape') setRenamingChatId(null);
                                                            }}
                                                            onBlur={() => handleCommitRenameChat(chat.id)}
                                                            autoFocus
                                                            className="w-full min-w-0 bg-white dark:bg-zinc-900 border border-sky-400 rounded px-1.5 py-0.5 text-xs text-zinc-900 dark:text-white focus:outline-none"
                                                        />
                                                    ) : (
                                                        <>
                                                            <span className="truncate">{chat.title}</span>
                                                            {chat.project && chat.project !== 'default' && (
                                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 shrink-0">
                                                                    {chat.project}
                                                                </span>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-0.5 shrink-0">
                                                    <span className="text-[10px] text-zinc-400 group-hover:hidden">
                                                        {formatRelativeTime(chat.updatedAt)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setRenamingChatId(chat.id);
                                                            setRenameChatValue(chat.title);
                                                        }}
                                                        className="hidden group-hover:inline-flex text-zinc-400 hover:text-zinc-800 dark:hover:text-white p-0.5"
                                                        title="Rename chat"
                                                    >
                                                        <Pencil size={11} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); togglePinChat(chat.id); }}
                                                        className="hidden group-hover:inline-flex text-zinc-400 hover:text-sky-600 p-0.5"
                                                        title="Pin chat"
                                                    >
                                                        <Pin size={11} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            const next = chatSessions.filter((c) => c.id !== chat.id);
                                                            setChatSessions(next);
                                                            localStorage.setItem('aura_chat_sessions', JSON.stringify(next));
                                                            if (chat.id === activeChatId) startNewChat();
                                                        }}
                                                        className="hidden group-hover:inline-flex text-zinc-400 hover:text-rose-600 p-0.5"
                                                        title="Delete chat"
                                                    >
                                                        <Trash2 size={11} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {unpinnedChats.length > visibleChatsCount && (
                                            <button
                                                type="button"
                                                onClick={() => setVisibleChatsCount((c) => c + 5)}
                                                className="w-full text-left px-3 py-1 text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
                                            >
                                                Show {unpinnedChats.length - visibleChatsCount} More
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    <div className="space-y-1 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
                        <button
                            type="button"
                            onClick={() => setShowSystemMonitor(!showSystemMonitor)}
                            className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${showSystemMonitor ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                        >
                            <Activity size={14} />
                            <span>Telemetry</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowSettings(!showSettings)}
                            className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${showSettings ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'}`}
                        >
                            <Settings size={14} />
                            <span>Settings</span>
                        </button>
                    </div>
                </aside>
                )}

                {/* Right Main Content */}
                <div className={`flex-1 flex flex-col relative overflow-hidden ${theme === 'dark' ? 'bg-[#141416]' : 'bg-white'}`}>
                    {/* Dribbble-Style Minimal Top Bar */}
                    <div className={`z-40 h-12 flex items-center justify-between px-4 select-none shrink-0 ${theme === 'dark' ? 'bg-[#141416]' : 'bg-white'}`} style={{ WebkitAppRegion: 'drag' }}>
                        <div className="flex items-center gap-2 text-xs">
                            {isCompactMode && (
                                <button
                                    type="button"
                                    onClick={() => setIsCompactMode(false)}
                                    title="Expand Sidebar"
                                    style={{ WebkitAppRegion: 'no-drag' }}
                                    className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                    <PanelLeftOpen size={15} />
                                </button>
                            )}
                            <span className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-medium text-xs">
                                <Sparkles size={13} />
                                <span>Aura Local</span>
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-600">·</span>
                            <span className="text-zinc-400">{currentProject}</span>
                        </div>

                        <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
                            <button
                                type="button"
                                onClick={() => setIsCommandPaletteOpen(true)}
                                title="Command Palette (Ctrl+K)"
                                aria-label="Command Palette"
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                                <Command size={15} />
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowSettings(!showSettings)}
                                title={`${userName || 'User'} · Settings`}
                                aria-label="User Profile Settings"
                                className="w-7 h-7 rounded-full bg-sky-600 text-white text-xs font-semibold flex items-center justify-center shadow-2xs"
                            >
                                {(userName || 'U').trim().charAt(0).toUpperCase()}
                            </button>

                            {electron && (
                                <>
                                    <button onClick={handleMinimize} title="Minimize" aria-label="Minimize" className="w-7 h-7 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors">
                                        <Minus size={14} />
                                    </button>
                                    <button onClick={handleMaximize} title="Maximize" aria-label="Maximize" className="w-7 h-7 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors">
                                        <div className="w-[11px] h-[11px] border-[1.5px] border-current rounded-[2px]" />
                                    </button>
                                    <button onClick={handleCloseRequest} title="Close" aria-label="Close" className="w-7 h-7 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md text-zinc-400 hover:text-rose-600 transition-colors">
                                        <X size={14} />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Center Stage */}
                    <div className="flex-1 relative flex flex-col items-center justify-center overflow-hidden">
                        {/* Optional Voice Orb Banner when Voice Mode is toggled */}
                        {isVoiceMode && (
                            <div className="pt-4 shrink-0 flex flex-col items-center">
                                <Visualizer
                                    audioData={aiAudioData}
                                    isListening={isLiveTalkEnabled || (isConnected && !isMuted)}
                                    statusLabel={
                                        isLiveTalkEnabled
                                            ? (liveTalkStatus === 'transcribing'
                                                ? 'Hearing...'
                                                : liveTalkStatus === 'loading'
                                                ? 'Loading...'
                                                : 'Listening')
                                            : (isConnected && !isMuted ? 'Listening' : 'Standby')
                                    }
                                    intensity={isLiveTalkEnabled ? (liveTalkStatus === 'transcribing' ? 0.45 : 0.18) : audioAmp}
                                    width={220}
                                    height={220}
                                    accent={accentTheme}
                                />
                            </div>
                        )}

                        <ChatModule
                            messages={messages}
                            inputValue={inputValue}
                            setInputValue={setInputValue}
                            handleSend={handleSend}
                            attachments={attachments}
                            setAttachments={setAttachments}
                            activeLocalModel={activeLocalModel}
                            availableModels={availableModels}
                            onSelectModel={(modelName) => {
                                setActiveLocalModel(modelName);
                                if (modelName !== 'auto') {
                                    socket.emit('update_settings', { local_llm: { model: modelName } });
                                }
                            }}
                            isConnected={isConnected}
                            isMuted={isMuted}
                            isVideoOn={isVideoOn}
                            isScreenWatchEnabled={isScreenWatchEnabled}
                            isWebSearchEnabled={isWebSearchEnabled}
                            onToggleWebSearch={() => setIsWebSearchEnabled((v) => !v)}
                            availableSkills={availableSkills}
                            activeSkill={activeSkill}
                            onSelectSkill={(id) => setActiveSkill((prev) => (prev === id ? '' : id))}
                            selectedWindow={selectedWindow}
                            onSelectWindow={(title) => {
                                setSelectedWindow(title);
                                socket.emit('capture_screen_preview', { window_title: title || null });
                            }}
                            openWindows={openWindows}
                            onRequestWindows={() => socket.emit('list_windows')}
                            isThinking={isThinking}
                            streamingText={streamingText}
                            isSpeakEnabled={isSpeakEnabled}
                            onToggleSpeak={() => {
                                const next = !isSpeakEnabled;
                                setIsSpeakEnabled(next);
                                isSpeakEnabledRef.current = next;
                                if (!next) stopSpeaking();
                            }}
                            isLiveTalkEnabled={isLiveTalkEnabled}
                            liveTalkStatus={liveTalkStatus}
                            onToggleLiveTalk={() => {
                                const next = !isLiveTalkEnabled;
                                setIsLiveTalkEnabled(next);
                                if (next) {
                                    setIsSpeakEnabled(true);
                                    isSpeakEnabledRef.current = true;
                                    socket.emit('start_live_talk');
                                } else {
                                    socket.emit('stop_live_talk');
                                    stopSpeaking();
                                }
                            }}
                            onSpeakText={speakText}
                            onStopGeneration={() => {
                                socket.emit('stop_local_llm');
                                stopSpeaking();
                            }}
                            onRegenerate={handleRegenerate}
                            screenPreview={screenPreview}
                            onRequestScreenPreview={() => socket.emit('capture_screen_preview', { window_title: selectedWindow || null })}
                            onTogglePower={togglePower}
                            onToggleMute={toggleMute}
                            onToggleVideo={toggleVideo}
                            onToggleScreenWatch={() => {
                                const next = !isScreenWatchEnabled;
                                setIsScreenWatchEnabled(next);
                                if (next) socket.emit('capture_screen_preview', { window_title: selectedWindow || null });
                            }}
                            onOpenScreenSharePicker={openScreenSharePicker}
                            onOpenSettings={() => setShowSettings(!showSettings)}
                            onToggleVoiceMode={() => {
                                const next = !isVoiceMode;
                                setIsVoiceMode(next);
                                if (next && !isLiveTalkEnabled) {
                                    setIsLiveTalkEnabled(true);
                                    setIsSpeakEnabled(true);
                                    isSpeakEnabledRef.current = true;
                                    socket.emit('start_live_talk');
                                } else if (!next && isLiveTalkEnabled) {
                                    setIsLiveTalkEnabled(false);
                                    socket.emit('stop_live_talk');
                                    stopSpeaking();
                                }
                            }}
                            onToggleCad={() => setShowCadWindow(!showCadWindow)}
                            onTogglePrinter={togglePrinterWindow}
                            onToggleBrowser={() => setShowBrowserWindow(!showBrowserWindow)}
                            onToggleKasa={toggleKasaWindow}
                            onQuickRun={(promptText, withScreen, overrideWindow) => {
                                const winTarget = typeof overrideWindow === 'string' ? overrideWindow : selectedWindow;
                                if (withScreen) {
                                    setIsScreenWatchEnabled(true);
                                    socket.emit('capture_screen_preview', { window_title: winTarget || null });
                                }
                                socket.emit('user_input', { text: promptText, include_screen: Boolean(withScreen), window_title: winTarget || null });
                                addMessage('You', promptText);
                            }}
                        />

                        <div
                            id="video"
                            className={`fixed bottom-4 right-4 transition-all duration-200 ${isVideoOn ? 'opacity-100' : 'opacity-0 pointer-events-none'} bg-white border border-zinc-200 shadow-xl rounded-xl p-1`}
                            style={{ zIndex: 20 }}
                        >
                            <div className="relative rounded-lg overflow-hidden w-72 aspect-video bg-zinc-950">
                        <video ref={videoRef} autoPlay muted className="absolute inset-0 w-full h-full object-cover opacity-0" />

                        <div className="absolute top-2 left-2 text-[10px] text-cyan-400 bg-black/60 backdrop-blur px-2 py-0.5 rounded border border-cyan-500/20 z-10 font-bold tracking-wider">CAM_01</div>

                        {/* Canvas for Displaying Video + Skeleton (Ensures overlap) */}
                        <canvas
                            ref={canvasRef}
                            className="absolute inset-0 w-full h-full opacity-80"
                            style={{ transform: isCameraFlipped ? 'scaleX(-1)' : 'none' }}
                        />
                    </div>
                </div>

                {/* Settings Modal - Moved outside Video so it shows independently */}
                {showSettings && (
                    <SettingsWindow
                        socket={socket}
                        micDevices={micDevices}
                        speakerDevices={speakerDevices}
                        webcamDevices={webcamDevices}
                        selectedMicId={selectedMicId}
                        setSelectedMicId={setSelectedMicId}
                        selectedSpeakerId={selectedSpeakerId}
                        setSelectedSpeakerId={setSelectedSpeakerId}
                        selectedWebcamId={selectedWebcamId}
                        setSelectedWebcamId={setSelectedWebcamId}
                        cursorSensitivity={cursorSensitivity}
                        setCursorSensitivity={setCursorSensitivity}
                        isCameraFlipped={isCameraFlipped}
                        setIsCameraFlipped={setIsCameraFlipped}
                        handleFileUpload={handleFileUpload}
                        userName={userName}
                        setUserName={setUserName}
                        theme={theme}
                        setTheme={setTheme}
                        showMascot={showMascot}
                        setShowMascot={setShowMascot}
                        isElectron={Boolean(electron)}
                        onMinimize={handleMinimize}
                        onMaximize={handleMaximize}
                        onCloseWindow={handleCloseRequest}
                        onClose={() => setShowSettings(false)}
                    />
                )}

                {/* 3D CAD Studio Window Overlay */}
                {showCadWindow && (
                    <div
                        id="cad"
                        className={`absolute flex flex-col transition-all duration-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-[0_20px_50px_rgba(0,0,0,0.14)] overflow-hidden rounded-2xl ${activeDragElement === 'cad' ? 'ring-2 ring-sky-500' : ''}`}
                        style={{
                            left: Math.min(elementPositions.cad?.x || 520, Math.max(220, window.innerWidth - 480)),
                            top: elementPositions.cad?.y || window.innerHeight / 2,
                            transform: 'translate(-50%, -50%)',
                            width: `${elementSizes.cad.w}px`,
                            height: `${elementSizes.cad.h}px`,
                            pointerEvents: 'auto',
                            zIndex: getZIndex('cad')
                        }}
                        onMouseDown={(e) => handleMouseDown(e, 'cad')}
                    >
                        {/* Clean Light SaaS Drag Handle Header */}
                        <div
                            data-drag-handle
                            className="h-10 bg-white dark:bg-zinc-900 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between px-4 cursor-grab active:cursor-grabbing shrink-0"
                        >
                            <span className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                                <Box size={14} className="text-sky-600" />
                                <span>3D CAD Studio</span>
                            </span>
                            <button
                                onClick={() => setShowCadWindow(false)}
                                className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <div className="relative z-20 flex-1 min-h-0">
                            <Suspense fallback={<div className="p-4 text-xs text-zinc-500">Loading 3D CAD Studio...</div>}>
                                <CadWindow
                                    data={cadData}
                                    thoughts={cadThoughts}
                                    retryInfo={cadRetryInfo}
                                    onClose={() => setShowCadWindow(false)}
                                    socket={socket}
                                />
                            </Suspense>
                        </div>
                    </div>
                )}


                {/* Browser Window Overlay */}
                {showBrowserWindow && (
                    <div
                        id="browser"
                        className={`absolute flex flex-col transition-all duration-200 
                        backdrop-blur-xl bg-black/40 border border-white/10 shadow-2xl overflow-hidden rounded-lg
                        ${activeDragElement === 'browser' ? 'ring-2 ring-green-500 bg-green-500/10' : ''}
                    `}
                        style={{
                            left: elementPositions.browser?.x || window.innerWidth / 2 - 200,
                            top: elementPositions.browser?.y || window.innerHeight / 2,
                            transform: 'translate(-50%, -50%)',
                            width: `${elementSizes.browser.w}px`,
                            height: `${elementSizes.browser.h}px`,
                            pointerEvents: 'auto',
                            zIndex: getZIndex('browser')
                        }}
                        onMouseDown={(e) => handleMouseDown(e, 'browser')}
                    >
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none mix-blend-overlay z-10"></div>
                        <div className="relative z-20 w-full h-full">
                            <BrowserWindow
                                imageSrc={browserData.image}
                                logs={browserData.logs}
                                onClose={() => setShowBrowserWindow(false)}
                                socket={socket}
                            />
                        </div>
                    </div>
                )}


                {/* System Telemetry HUD */}
                {showSystemMonitor && (
                    <SystemMonitorWindow
                        socket={socket}
                        isConnected={isConnected}
                        position={elementPositions['system-monitor'] || { x: window.innerWidth - 220, y: 210 }}
                        onMouseDown={(e) => handleMouseDown(e, 'system-monitor')}
                        onClose={() => setShowSystemMonitor(false)}
                        activeDragElement={activeDragElement}
                        isModularMode={isModularMode}
                        accent={accentTheme}
                    />
                )}

                {/* Memory Prompt removed - memory is now actively saved to project */}

                {/* Kasa Window */}
                {showKasaWindow && (
                    <KasaWindow
                        socket={socket}
                        position={elementPositions.kasa}
                        activeDragElement={activeDragElement}
                        setActiveDragElement={setActiveDragElement}
                        devices={kasaDevices}
                        onClose={() => setShowKasaWindow(false)}
                        onMouseDown={(e) => handleMouseDown(e, 'kasa')}
                        zIndex={getZIndex('kasa')}
                    />
                )}

                {/* Printer Window */}
                {showPrinterWindow && (
                    <PrinterWindow
                        socket={socket}
                        onClose={() => setShowPrinterWindow(false)}
                        position={elementPositions.printer}
                        onMouseDown={(e) => handleMouseDown(e, 'printer')}
                        activeDragElement={activeDragElement}
                        setActiveDragElement={setActiveDragElement}
                        zIndex={getZIndex('printer')}
                    />
                )}

                {/* Memory Prompt removed - memory is now actively saved to project */}

                {/* Tool Confirmation Modal */}
                <ConfirmationPopup
                    request={confirmationRequest}
                    onConfirm={handleConfirmTool}
                    onDeny={handleDenyTool}
                />

                {showMascot && !showSplash && !electron && (
                    <AuraMascotPet
                        isThinking={Boolean(isThinking || streamingText)}
                        isLiveTalkEnabled={isLiveTalkEnabled}
                        isScreenWatchEnabled={isScreenWatchEnabled}
                        onAnalyzeScreen={() => openScreenSharePicker('Look at my screen and help me with what I am working on.')}
                        onToggleLiveTalk={() => {
                            const next = !isLiveTalkEnabled;
                            setIsLiveTalkEnabled(next);
                            if (next) {
                                setIsSpeakEnabled(true);
                                isSpeakEnabledRef.current = true;
                                socket.emit('start_live_talk');
                            } else {
                                socket.emit('stop_live_talk');
                                stopSpeaking();
                            }
                        }}
                        onOpenCommands={() => setIsCommandPaletteOpen(true)}
                        onHide={() => setShowMascot(false)}
                    />
                )}

                <ScreenShareModal
                    isOpen={showScreenShareModal}
                    sources={screenSources.length > 0 ? screenSources : [
                        { id: 'screen:0', name: 'Full Screen (Primary Display)', kind: 'screen', thumbnail: null },
                        ...openWindows.map((w, idx) => ({ id: `window:${idx}`, name: w, kind: 'window', thumbnail: null })),
                    ]}
                    isLoading={isLoadingScreenSources}
                    onRefresh={loadScreenSources}
                    onClose={() => {
                        setShowScreenShareModal(false);
                        setPendingScreenSharePrompt('');
                    }}
                    onSelectSource={(src) => {
                        const winTarget = src.kind === 'screen' ? '' : src.name;
                        setSelectedWindow(winTarget);
                        setIsScreenWatchEnabled(true);
                        socket.emit('capture_screen_preview', { window_title: winTarget || null });
                        setShowScreenShareModal(false);
                        if (pendingScreenSharePrompt) {
                            const p = pendingScreenSharePrompt;
                            setPendingScreenSharePrompt('');
                            socket.emit('user_input', {
                                text: p,
                                include_screen: true,
                                window_title: winTarget || null,
                            });
                            addMessage('You', p);
                        }
                    }}
                />

                <CommandPalette
                    isOpen={isCommandPaletteOpen}
                    onClose={() => setIsCommandPaletteOpen(false)}
                    actions={[
                        { id: 'screen-watch', label: isScreenWatchEnabled ? 'Disable Screen Watch' : 'Enable Screen Watch', category: 'Companion', icon: Monitor, onSelect: () => { const n = !isScreenWatchEnabled; setIsScreenWatchEnabled(n); if (n) socket.emit('capture_screen_preview'); } },
                        { id: 'debug-screen', label: 'Debug Error on My Screen', category: 'Developer', icon: Sparkles, onSelect: () => { setIsScreenWatchEnabled(true); socket.emit('user_input', { text: 'Look at my screen, identify any error or bug, and give me the exact fix.', include_screen: true }); addMessage('You', 'Debug error on my screen'); } },
                        { id: 'explain-code', label: 'Explain Code on Screen', category: 'Developer', icon: Sparkles, onSelect: () => { setIsScreenWatchEnabled(true); socket.emit('user_input', { text: 'Explain the code currently visible on my screen concisely.', include_screen: true }); addMessage('You', 'Explain code on screen'); } },
                        { id: 'compact-mode', label: isCompactMode ? 'Expand Sidebar' : 'Compact Companion Mode', category: 'Layout', icon: PanelLeftClose, onSelect: () => setIsCompactMode(!isCompactMode) },
                        { id: 'voice-mode', label: isVoiceMode ? 'Switch to Text Mode' : 'Switch to Voice Mode', category: 'Voice', icon: Mic, onSelect: () => setIsVoiceMode(!isVoiceMode) },
                        { id: 'telemetry', label: 'Toggle System Telemetry HUD', category: 'Monitor', icon: Activity, onSelect: () => setShowSystemMonitor(!showSystemMonitor) },
                        { id: 'cad', label: 'Toggle 3D CAD Studio', category: 'Tools', icon: Box, onSelect: () => setShowCadWindow(!showCadWindow) },
                        { id: 'printer', label: 'Toggle 3D Printer Panel', category: 'Tools', icon: Printer, onSelect: () => togglePrinterWindow() },
                        { id: 'settings', label: 'Open Settings', category: 'System', icon: Settings, onSelect: () => setShowSettings(!showSettings) },
                        { id: 'new-chat', label: 'Clear Chat (New Session)', category: 'Session', icon: RotateCcw, onSelect: () => setMessages([]) },
                    ]}
                />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default App;
