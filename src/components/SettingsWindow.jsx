import React, { useState, useEffect, useMemo } from 'react';
import {
    ArrowLeft,
    Search,
    User,
    Settings,
    Sun,
    Moon,
    Mic,
    Sliders,
    Keyboard,
    Database,
    Upload,
    Shield,
    CheckCircle2,
    AlertCircle,
    Trash2,
    Minus,
    X,
    RefreshCw,
    Download
} from 'lucide-react';

const CURRENT_APP_VERSION = '1.0.0';
const LATEST_RELEASE_API = 'https://api.github.com/repos/Rehann2412/aura-ai/releases/latest';
const LATEST_RELEASE_PAGE = 'https://github.com/Rehann2412/aura-ai/releases/latest';

function isNewerVersion(latestTag, currentVersion) {
    const clean = (v) => String(v || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const a = clean(latestTag);
    const b = clean(currentVersion);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if ((a[i] || 0) > (b[i] || 0)) return true;
        if ((a[i] || 0) < (b[i] || 0)) return false;
    }
    return false;
}

function UpdateCheckerButton({ isDark }) {
    const [status, setStatus] = useState('idle'); // idle | checking | latest | available | offline
    const [latestVersion, setLatestVersion] = useState('');
    const [releaseUrl, setReleaseUrl] = useState(LATEST_RELEASE_PAGE);

    const checkForUpdates = async () => {
        setStatus('checking');
        try {
            const resp = await fetch(LATEST_RELEASE_API, {
                headers: { Accept: 'application/vnd.github+json' },
            });
            if (!resp.ok) throw new Error('HTTP error');
            const data = await resp.json();
            const tag = data.tag_name || '';
            setLatestVersion(tag);
            setReleaseUrl(data.html_url || LATEST_RELEASE_PAGE);
            setStatus(isNewerVersion(tag, CURRENT_APP_VERSION) ? 'available' : 'latest');
        } catch {
            setStatus('offline');
        }
    };

    if (status === 'available') {
        return (
            <a
                href={releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-medium hover:underline"
            >
                <Download size={11} />
                Update {latestVersion}
            </a>
        );
    }

    return (
        <button
            type="button"
            onClick={checkForUpdates}
            disabled={status === 'checking'}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors ${
                isDark
                    ? 'border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
                    : 'border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
            title="Check GitHub Releases for a newer version"
        >
            <RefreshCw size={10} className={status === 'checking' ? 'animate-spin' : ''} />
            {status === 'checking'
                ? 'Checking...'
                : status === 'latest'
                ? `Up to date`
                : status === 'offline'
                ? 'Offline'
                : 'Check updates'}
        </button>
    );
}

const TOOLS = [
    { id: 'generate_cad', label: 'Generate CAD' },
    { id: 'run_web_agent', label: 'Web Agent' },
    { id: 'create_directory', label: 'Create Folder' },
    { id: 'write_file', label: 'Write File' },
    { id: 'read_directory', label: 'Read Directory' },
    { id: 'read_file', label: 'Read File' },
    { id: 'create_project', label: 'Create Project' },
    { id: 'switch_project', label: 'Switch Project' },
    { id: 'list_projects', label: 'List Projects' },
    { id: 'list_smart_devices', label: 'List Devices' },
    { id: 'control_light', label: 'Control Light' },
    { id: 'discover_printers', label: 'Discover Printers' },
    { id: 'print_stl', label: 'Print 3D Model' },
    { id: 'iterate_cad', label: 'Iterate CAD' },
];

const NAV_GROUPS = [
    {
        group: 'Account',
        items: [
            { id: 'account', label: 'Profile & Security', icon: User, keywords: 'name face auth profile account user' },
        ]
    },
    {
        group: 'App',
        items: [
            { id: 'general', label: 'General & Local LLM', icon: Settings, keywords: 'ollama local llm model url api' },
            { id: 'appearance', label: 'Appearance', icon: Sun, keywords: 'theme light dark mode appearance' },
            { id: 'voice', label: 'Voice', icon: Mic, keywords: 'microphone speaker audio voice reply' },
            { id: 'configuration', label: 'Configuration', icon: Sliders, keywords: 'webcam cursor gesture tool confirmations' },
            { id: 'shortcuts', label: 'Keyboard shortcuts', icon: Keyboard, keywords: 'shortcuts ctrl k upload enter' },
        ]
    },
    {
        group: 'Data & Privacy',
        items: [
            { id: 'data', label: 'Memory & Storage', icon: Database, keywords: 'memory upload txt clear cache pins' },
        ]
    }
];

const Toggle = ({ checked, onChange }) => (
    <button
        type="button"
        onClick={onChange}
        className={`relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 ${
            checked ? 'bg-sky-600' : 'bg-slate-300 dark:bg-zinc-700'
        }`}
    >
        <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${
                checked ? 'translate-x-5' : 'translate-x-0'
            }`}
        />
    </button>
);

const SettingsWindow = ({
    socket,
    micDevices,
    speakerDevices,
    webcamDevices,
    selectedMicId,
    setSelectedMicId,
    selectedSpeakerId,
    setSelectedSpeakerId,
    selectedWebcamId,
    setSelectedWebcamId,
    cursorSensitivity,
    setCursorSensitivity,
    isCameraFlipped,
    setIsCameraFlipped,
    handleFileUpload,
    userName = 'Rehan',
    setUserName,
    theme = 'light',
    setTheme,
    showMascot = true,
    setShowMascot,
    isElectron = false,
    onMinimize,
    onMaximize,
    onCloseWindow,
    onClose
}) => {
    const [activeSection, setActiveSection] = useState('account');
    const [searchQuery, setSearchQuery] = useState('');
    const [permissions, setPermissions] = useState({});
    const [faceAuthEnabled, setFaceAuthEnabled] = useState(false);
    const [localLlmEnabled, setLocalLlmEnabled] = useState(true);
    const [localLlmUrl, setLocalLlmUrl] = useState('http://127.0.0.1:11434/v1');
    const [localLlmModel, setLocalLlmModel] = useState('qwen2.5vl:3b');
    const [localLlmHealth, setLocalLlmHealth] = useState(null);
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [clearedNotice, setClearedNotice] = useState(false);
    const [memories, setMemories] = useState([]);
    const [newMemoryText, setNewMemoryText] = useState('');
    const [memoryError, setMemoryError] = useState('');
    const [sttEngine, setSttEngine] = useState('faster-whisper');
    const [sttLanguage, setSttLanguage] = useState('en');
    const [sttStatus, setSttStatus] = useState(null);

    useEffect(() => {
        socket.emit('get_settings');
        socket.emit('local_llm_status', { base_url: localLlmUrl });
        socket.emit('list_memories', {});
        socket.emit('get_voice_stt_status', {});

        const handleHealth = (res) => setLocalLlmHealth(res);
        const handleVoiceSttStatus = (res) => {
            if (!res) return;
            setSttStatus(res);
            if (res.engine) setSttEngine(res.engine);
            if (res.language) setSttLanguage(res.language);
        };
        const handleMemoriesList = (res) => {
            if (Array.isArray(res?.memories)) setMemories(res.memories);
            setMemoryError('');
        };
        const handleMemoriesError = (res) => {
            setMemoryError(res?.error || 'Could not save memory.');
        };
        const handleSettings = (settings) => {
            if (!settings) return;
            if (settings.tool_permissions) setPermissions(settings.tool_permissions);
            if (typeof settings.face_auth_enabled !== 'undefined') {
                setFaceAuthEnabled(settings.face_auth_enabled);
                localStorage.setItem('face_auth_enabled', settings.face_auth_enabled);
            }
            if (settings.local_llm) {
                setLocalLlmEnabled(Boolean(settings.local_llm.enabled));
                if (settings.local_llm.base_url) setLocalLlmUrl(settings.local_llm.base_url);
                if (settings.local_llm.model) setLocalLlmModel(settings.local_llm.model);
            }
            if (settings.voice_stt) {
                if (settings.voice_stt.engine) setSttEngine(settings.voice_stt.engine);
                if (settings.voice_stt.language) setSttLanguage(settings.voice_stt.language);
            }
        };

        socket.on('local_llm_status', handleHealth);
        socket.on('settings', handleSettings);
        socket.on('memories_list', handleMemoriesList);
        socket.on('memories_error', handleMemoriesError);
        socket.on('voice_stt_status', handleVoiceSttStatus);
        return () => {
            socket.off('settings', handleSettings);
            socket.off('local_llm_status', handleHealth);
            socket.off('memories_list', handleMemoriesList);
            socket.off('memories_error', handleMemoriesError);
            socket.off('voice_stt_status', handleVoiceSttStatus);
        };
    }, [socket]);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const filteredGroups = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return NAV_GROUPS;
        return NAV_GROUPS.map((g) => ({
            ...g,
            items: g.items.filter(
                (item) =>
                    item.label.toLowerCase().includes(q) ||
                    item.keywords.toLowerCase().includes(q)
            ),
        })).filter((g) => g.items.length > 0);
    }, [searchQuery]);

    const togglePermission = (toolId) => {
        const currentVal = permissions[toolId] !== false;
        socket.emit('update_settings', { tool_permissions: { [toolId]: !currentVal } });
    };

    const toggleFaceAuth = () => {
        const newVal = !faceAuthEnabled;
        setFaceAuthEnabled(newVal);
        localStorage.setItem('face_auth_enabled', newVal);
        socket.emit('update_settings', { face_auth_enabled: newVal });
    };

    const toggleCameraFlip = () => {
        const newVal = !isCameraFlipped;
        setIsCameraFlipped(newVal);
        socket.emit('update_settings', { camera_flipped: newVal });
    };

    const onMemoryFileChange = (e) => {
        const f = e.target.files?.[0];
        if (f) setUploadedFileName(f.name);
        handleFileUpload(e);
    };

    const handleClearLocalData = () => {
        localStorage.removeItem('aura_pinned_chats');
        localStorage.removeItem('aura_pinned_projects');
        setClearedNotice(true);
        setTimeout(() => setClearedNotice(false), 2500);
    };

    const isDark = theme === 'dark';

    return (
        <div
            className={`fixed inset-0 z-50 flex ${
                isDark ? 'dark bg-[#141416] text-zinc-100' : 'bg-white text-slate-900'
            }`}
        >
            {/* Left Settings Sidebar (SS 1 layout) */}
            <aside
                className={`w-64 shrink-0 border-r flex flex-col px-3 py-4 ${
                    isDark ? 'bg-[#18181b] border-zinc-800' : 'bg-[#F9FAFB] border-slate-200/80'
                }`}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors mb-3 ${
                        isDark
                            ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                            : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                    }`}
                >
                    <ArrowLeft size={15} />
                    <span>Back to app</span>
                </button>

                <div className="relative mb-4">
                    <Search
                        size={14}
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                            isDark ? 'text-zinc-500' : 'text-slate-400'
                        }`}
                    />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search"
                        className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-[13px] border outline-none transition-colors ${
                            isDark
                                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:border-zinc-600'
                                : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-sky-400'
                        }`}
                    />
                </div>

                {/* Profile Mini Header */}
                <div className="mb-4">
                    <div
                        className={`px-2.5 text-[11px] font-medium mb-1.5 ${
                            isDark ? 'text-zinc-500' : 'text-slate-400'
                        }`}
                    >
                        Profile
                    </div>
                    <button
                        type="button"
                        onClick={() => setActiveSection('account')}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                            isDark ? 'hover:bg-zinc-800/70' : 'hover:bg-slate-200/50'
                        }`}
                    >
                        <div className="w-7 h-7 rounded-full bg-sky-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                            {(userName || 'R').trim().charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <div className="text-[13px] font-medium truncate">{userName || 'Rehan'}</div>
                            <div className={`text-[11px] truncate ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                                Local Companion
                            </div>
                        </div>
                    </button>
                </div>

                {/* Nav Groups */}
                <nav className="flex-1 overflow-y-auto space-y-4 pr-0.5">
                    {filteredGroups.map((group) => (
                        <div key={group.group}>
                            <div
                                className={`px-2.5 text-[11px] font-medium mb-1 ${
                                    isDark ? 'text-zinc-500' : 'text-slate-400'
                                }`}
                            >
                                {group.group}
                            </div>
                            <div className="space-y-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = activeSection === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => setActiveSection(item.id)}
                                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                                                active
                                                    ? isDark
                                                        ? 'bg-zinc-800 text-white'
                                                        : 'bg-sky-50 text-sky-700'
                                                    : isDark
                                                    ? 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                                                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                                            }`}
                                        >
                                            <Icon size={15} className="shrink-0" />
                                            <span className="truncate">{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>
            </aside>

            {/* Right Settings Content Pane */}
            <main className="flex-1 flex flex-col overflow-hidden">
                <div
                    className="h-12 px-4 flex items-center justify-end gap-2 shrink-0 select-none"
                    style={{ WebkitAppRegion: 'drag' }}
                >
                    <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
                        {isElectron && (
                            <>
                                <button
                                    type="button"
                                    onClick={onMinimize}
                                    title="Minimize"
                                    aria-label="Minimize"
                                    className="w-7 h-7 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                                >
                                    <Minus size={14} />
                                </button>
                                <button
                                    type="button"
                                    onClick={onMaximize}
                                    title="Maximize"
                                    aria-label="Maximize"
                                    className="w-7 h-7 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                                >
                                    <div className="w-[11px] h-[11px] border-[1.5px] border-current rounded-[2px]" />
                                </button>
                                <button
                                    type="button"
                                    onClick={onCloseWindow}
                                    title="Close"
                                    aria-label="Close"
                                    className="w-7 h-7 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md text-zinc-400 hover:text-rose-600 transition-colors"
                                >
                                    <X size={14} />
                                </button>
                            </>
                        )}
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto flex flex-col">
                <div className="w-full max-w-3xl mx-auto px-8 pb-9 pt-2 flex-1 flex flex-col">
                    {activeSection === 'account' && (
                        <div>
                            <h1 className="text-xl font-semibold">Profile & Security</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Review your local companion identity and biometric lock settings
                            </p>

                            <div className={`text-xs font-semibold mb-2 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                                Details
                            </div>
                            <div className={`divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Display Name</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Your local workspace name (stored only on this device)
                                        </div>
                                    </div>
                                    <input
                                        type="text"
                                        value={userName}
                                        onChange={(e) => setUserName && setUserName(e.target.value)}
                                        placeholder="Your Name"
                                        className={`w-48 px-3 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-sky-500'
                                                : 'bg-white border-slate-200 text-slate-800 focus:border-sky-500'
                                        }`}
                                    />
                                </div>
                                <div className="flex items-center justify-between py-4">
                                    <div>
                                        <div className="text-sm font-medium">Runtime Mode</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            100% private local inference via Ollama & Faster-Whisper
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600">
                                        Local Offline
                                    </span>
                                </div>
                                <div className="flex items-center justify-between py-4 gap-4">
                                    <div className="flex items-start gap-2.5">
                                        <Shield size={16} className="text-sky-600 mt-0.5 shrink-0" />
                                        <div>
                                            <div className="text-sm font-medium">Face Authentication</div>
                                            <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                                Require local webcam face match on startup (run <code className="font-mono text-[11px]">python backend/capture_face.py</code> to enroll)
                                            </div>
                                        </div>
                                    </div>
                                    <Toggle checked={faceAuthEnabled} onChange={toggleFaceAuth} />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'general' && (
                        <div>
                            <h1 className="text-xl font-semibold">General & Local LLM</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Configure your local Ollama engine and default vision/chat model
                            </p>

                            <div className={`divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Use Local LLM for Chat & Screen</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Route prompts and screen captures to your local Ollama server
                                        </div>
                                    </div>
                                    <Toggle
                                        checked={localLlmEnabled}
                                        onChange={() => {
                                            const next = !localLlmEnabled;
                                            setLocalLlmEnabled(next);
                                            socket.emit('update_settings', {
                                                local_llm: { enabled: next, base_url: localLlmUrl, model: localLlmModel }
                                            });
                                        }}
                                    />
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div className="shrink-0">
                                        <div className="text-sm font-medium">API Base URL</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Ollama or LM Studio OpenAI-compatible endpoint
                                        </div>
                                    </div>
                                    <input
                                        type="text"
                                        value={localLlmUrl}
                                        onChange={(e) => setLocalLlmUrl(e.target.value)}
                                        onBlur={() =>
                                            socket.emit('update_settings', {
                                                local_llm: { enabled: localLlmEnabled, base_url: localLlmUrl, model: localLlmModel }
                                            })
                                        }
                                        className={`w-64 px-3 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-sky-500'
                                                : 'bg-white border-slate-200 text-slate-800 focus:border-sky-500'
                                        }`}
                                    />
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div className="shrink-0">
                                        <div className="text-sm font-medium">Default Model</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Active fallback model when Auto is not overridden
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={localLlmModel}
                                            onChange={(e) => setLocalLlmModel(e.target.value)}
                                            onBlur={() =>
                                                socket.emit('update_settings', {
                                                    local_llm: { enabled: localLlmEnabled, base_url: localLlmUrl, model: localLlmModel }
                                                })
                                            }
                                            className={`w-44 px-3 py-1.5 rounded-lg text-sm border outline-none ${
                                                isDark
                                                    ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus:border-sky-500'
                                                    : 'bg-white border-slate-200 text-slate-800 focus:border-sky-500'
                                            }`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => socket.emit('local_llm_status', { base_url: localLlmUrl })}
                                            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium transition-colors"
                                        >
                                            Test API
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {localLlmHealth && (
                                <div
                                    className={`mt-4 flex items-center gap-2 text-xs font-medium px-3 py-2.5 rounded-xl border ${
                                        localLlmHealth.ok
                                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600'
                                            : 'bg-amber-500/10 border-amber-500/20 text-amber-600'
                                    }`}
                                >
                                    {localLlmHealth.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                                    <span>
                                        {localLlmHealth.ok
                                            ? `Connected to Ollama (${localLlmHealth.models.length} model${localLlmHealth.models.length === 1 ? '' : 's'} installed: ${localLlmHealth.models.join(', ')})`
                                            : `Offline: ${localLlmHealth.error}`}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {activeSection === 'appearance' && (
                        <div>
                            <h1 className="text-xl font-semibold">Appearance</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Switch between crisp Light SaaS and Dark mode
                            </p>

                            <div className="grid grid-cols-2 gap-4 max-w-md">
                                <button
                                    type="button"
                                    onClick={() => setTheme && setTheme('light')}
                                    className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                                        !isDark
                                            ? 'border-sky-600 bg-sky-50/70 text-sky-900 ring-2 ring-sky-600/20'
                                            : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                                    }`}
                                >
                                    <Sun size={18} className={!isDark ? 'text-sky-600' : 'text-zinc-400'} />
                                    <div>
                                        <div className="text-sm font-semibold">Light SaaS</div>
                                        <div className="text-xs opacity-70">Clean Preline studio</div>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setTheme && setTheme('dark')}
                                    className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                                        isDark
                                            ? 'border-sky-500 bg-zinc-800 text-white ring-2 ring-sky-500/20'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                    }`}
                                >
                                    <Moon size={18} className={isDark ? 'text-sky-400' : 'text-slate-500'} />
                                    <div>
                                        <div className="text-sm font-semibold">Dark Mode</div>
                                        <div className="text-xs opacity-70">Low-glare workspace</div>
                                    </div>
                                </button>
                            </div>

                            <div className={`mt-8 divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4">
                                    <div>
                                        <div className="text-sm font-medium">On-Screen Mascot Pet</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Show floating draggable pixel-art Aura companion for quick screen &amp; voice help
                                        </div>
                                    </div>
                                    <Toggle checked={showMascot} onChange={() => setShowMascot && setShowMascot(!showMascot)} />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'voice' && (
                        <div>
                            <h1 className="text-xl font-semibold">Voice & Audio</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Select your microphone and speaker for Hands-Free Live Talk & Edge-TTS
                            </p>

                            <div className={`divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Microphone</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Input device for Faster-Whisper speech recognition
                                        </div>
                                    </div>
                                    <select
                                        value={selectedMicId}
                                        onChange={(e) => setSelectedMicId(e.target.value)}
                                        className={`w-72 min-w-0 truncate pl-3 pr-8 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                                : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                    >
                                        {micDevices.map((device, i) => (
                                            <option key={device.deviceId} value={device.deviceId}>
                                                {device.label || `Microphone ${i + 1}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Speaker</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Output device for Ava & Swara neural voice
                                        </div>
                                    </div>
                                    <select
                                        value={selectedSpeakerId}
                                        onChange={(e) => setSelectedSpeakerId(e.target.value)}
                                        className={`w-72 min-w-0 truncate pl-3 pr-8 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                                : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                    >
                                        {speakerDevices.map((device, i) => (
                                            <option key={device.deviceId} value={device.deviceId}>
                                                {device.label || `Speaker ${i + 1}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-medium">Offline STT Engine</span>
                                            {sttStatus?.fallback_active && (
                                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 font-medium">
                                                    Fallback → faster-whisper
                                                </span>
                                            )}
                                            {sttStatus && !sttStatus.fallback_active && (
                                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-medium">
                                                    Active: {sttStatus.effective_engine}
                                                </span>
                                            )}
                                        </div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            {sttStatus?.tinyasr_available
                                                ? 'Both Faster-Whisper and Telegram TinyASR are ready offline.'
                                                : 'TinyASR needs a prebuilt wheel (Linux/macOS or WSL); falls back safely to Faster-Whisper on Windows.'}
                                        </div>
                                    </div>
                                    <select
                                        value={sttEngine}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            setSttEngine(next);
                                            socket.emit('update_settings', {
                                                voice_stt: { engine: next, language: sttLanguage },
                                            });
                                        }}
                                        className={`w-72 min-w-0 truncate pl-3 pr-8 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                                : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                    >
                                        <option value="faster-whisper">Faster-Whisper (Default · Best for Hinglish)</option>
                                        <option value="tinyasr">TinyASR (Optional · Telegram ~35 MB)</option>
                                    </select>
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Speech Language</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Language hint for offline voice transcription
                                        </div>
                                    </div>
                                    <select
                                        value={sttLanguage}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            setSttLanguage(next);
                                            socket.emit('update_settings', {
                                                voice_stt: { engine: sttEngine, language: next },
                                            });
                                        }}
                                        className={`w-72 min-w-0 truncate pl-3 pr-8 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                                : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                    >
                                        <option value="en">English / Hinglish (en)</option>
                                        <option value="hi">Hindi (hi)</option>
                                        <option value="auto">Auto-detect</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'configuration' && (
                        <div>
                            <h1 className="text-xl font-semibold">Configuration</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Camera, hand gesture sensitivity, and safety confirmations for tools
                            </p>

                            <div className={`divide-y border-t border-b mb-8 ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Webcam</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Camera used for Face Auth and Hand Gestures
                                        </div>
                                    </div>
                                    <select
                                        value={selectedWebcamId}
                                        onChange={(e) => setSelectedWebcamId(e.target.value)}
                                        className={`w-72 min-w-0 truncate pl-3 pr-8 py-1.5 rounded-lg text-sm border outline-none ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                                : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                    >
                                        {webcamDevices.map((device, i) => (
                                            <option key={device.deviceId} value={device.deviceId}>
                                                {device.label || `Camera ${i + 1}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center justify-between py-4 gap-6">
                                    <div>
                                        <div className="text-sm font-medium">Cursor Sensitivity</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Air-mouse pointer speed ({cursorSensitivity}x)
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 w-56">
                                        <input
                                            type="range"
                                            min="1.0"
                                            max="5.0"
                                            step="0.1"
                                            value={cursorSensitivity}
                                            onChange={(e) => setCursorSensitivity(parseFloat(e.target.value))}
                                            className="w-full accent-sky-600 cursor-pointer"
                                        />
                                        <span className="text-xs font-mono w-9 text-right">{cursorSensitivity}x</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between py-4">
                                    <div>
                                        <div className="text-sm font-medium">Flip Camera Horizontal</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Mirror webcam feed for natural hand tracking
                                        </div>
                                    </div>
                                    <Toggle checked={isCameraFlipped} onChange={toggleCameraFlip} />
                                </div>
                            </div>

                            <div className={`text-xs font-semibold mb-3 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                                Tool Confirmations
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {TOOLS.map((tool) => {
                                    const isRequired = permissions[tool.id] !== false;
                                    return (
                                        <div
                                            key={tool.id}
                                            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs ${
                                                isDark
                                                    ? 'bg-zinc-900/80 border-zinc-800 text-zinc-200'
                                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                                            }`}
                                        >
                                            <span className="font-medium">{tool.label}</span>
                                            <Toggle checked={isRequired} onChange={() => togglePermission(tool.id)} />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {activeSection === 'shortcuts' && (
                        <div>
                            <h1 className="text-xl font-semibold">Keyboard shortcuts</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Fast navigation and composer controls
                            </p>

                            <div className={`divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                {[
                                    ['Open Command Palette', 'Ctrl + K'],
                                    ['Upload photos or files', 'Ctrl + U'],
                                    ['Paste screenshot from clipboard', 'Ctrl + V'],
                                    ['Send message', 'Enter'],
                                    ['Insert new line', 'Shift + Enter'],
                                    ['Close modal / overlay', 'Esc'],
                                ].map(([label, keys]) => (
                                    <div key={label} className="flex items-center justify-between py-3.5">
                                        <span className="text-sm">{label}</span>
                                        <kbd
                                            className={`px-2.5 py-1 rounded-md text-xs font-mono border ${
                                                isDark
                                                    ? 'bg-zinc-900 border-zinc-700 text-zinc-300'
                                                    : 'bg-slate-100 border-slate-200 text-slate-700'
                                            }`}
                                        >
                                            {keys}
                                        </kbd>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeSection === 'data' && (
                        <div>
                            <h1 className="text-xl font-semibold">Memory & Storage</h1>
                            <p className={`text-sm mt-1 mb-7 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                Manage long-term context files and local sidebar pins
                            </p>

                            <div className={`divide-y border-t border-b ${isDark ? 'divide-zinc-800 border-zinc-800' : 'divide-slate-200 border-slate-200'}`}>
                                <div className="flex items-center justify-between py-4 gap-4">
                                    <div>
                                        <div className="text-sm font-medium">Upload Memory Text (.txt)</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            {uploadedFileName ? `Uploaded: ${uploadedFileName}` : 'Add personal notes or project context for Aura'}
                                        </div>
                                    </div>
                                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium cursor-pointer transition-colors">
                                        <Upload size={14} />
                                        <span>Choose .txt file</span>
                                        <input
                                            type="file"
                                            accept=".txt"
                                            onChange={onMemoryFileChange}
                                            className="hidden"
                                        />
                                    </label>
                                </div>

                                <div className="flex items-center justify-between py-4 gap-4">
                                    <div>
                                        <div className="text-sm font-medium">Reset Pinned Chats & Projects</div>
                                        <div className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            {clearedNotice ? 'Pins cleared!' : 'Clear local pin preferences stored in browser'}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleClearLocalData}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors"
                                    >
                                        <Trash2 size={13} />
                                        <span>Clear pins</span>
                                    </button>
                                </div>
                            </div>

                            {/* Local Persistent Memory Manager */}
                            <div className="mt-7">
                                <div className="flex items-center justify-between mb-2">
                                    <div>
                                        <h2 className="text-sm font-semibold">Saved Memories (Local)</h2>
                                        <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                            Stored offline in <code className="font-mono text-[11px]">backend/memory_store.json</code>. Tip: chat me <code className="font-mono text-[11px]">remember ...</code> ya <code className="font-mono text-[11px]">yaad rakho ...</code> bolkar bhi save kar sakte ho.
                                        </p>
                                    </div>
                                    {memories.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => socket.emit('clear_memories', {})}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors shrink-0"
                                        >
                                            <Trash2 size={12} />
                                            <span>Clear all</span>
                                        </button>
                                    )}
                                </div>

                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        const trimmed = newMemoryText.trim();
                                        if (!trimmed) return;
                                        socket.emit('add_memory', { text: trimmed });
                                        setNewMemoryText('');
                                    }}
                                    className="flex items-center gap-2 mt-3"
                                >
                                    <input
                                        type="text"
                                        value={newMemoryText}
                                        onChange={(e) => {
                                            setNewMemoryText(e.target.value);
                                            if (memoryError) setMemoryError('');
                                        }}
                                        placeholder="e.g. Mera naam Rehan hai, main FastAPI + React use karta hoon"
                                        className={`flex-1 min-w-0 px-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40 ${
                                            isDark
                                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 placeholder-zinc-500'
                                                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                                        }`}
                                    />
                                    <button
                                        type="submit"
                                        className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium transition-colors shrink-0"
                                    >
                                        Save
                                    </button>
                                </form>

                                {memoryError && (
                                    <p className="text-xs text-red-500 mt-1.5">{memoryError}</p>
                                )}

                                <div className={`mt-3 rounded-xl border divide-y max-h-56 overflow-y-auto ${
                                    isDark
                                        ? 'border-zinc-800 divide-zinc-800 bg-zinc-900/40'
                                        : 'border-slate-200 divide-slate-200 bg-slate-50/40'
                                }`}>
                                    {memories.length === 0 ? (
                                        <div className={`px-3.5 py-4 text-xs ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                                            No saved memories yet.
                                        </div>
                                    ) : (
                                        memories.map((mem) => (
                                            <div key={mem.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                                                <div className="min-w-0">
                                                    <p className="text-xs leading-relaxed break-words">{mem.text}</p>
                                                    {mem.created_at && (
                                                        <p className={`text-[10px] mt-0.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                                                            {mem.created_at.replace('T', ' ').replace('+00:00', ' UTC')}
                                                        </p>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => socket.emit('delete_memory', { id: mem.id })}
                                                    title="Delete memory"
                                                    aria-label="Delete memory"
                                                    className={`p-1 rounded-md transition-colors shrink-0 ${
                                                        isDark
                                                            ? 'text-zinc-500 hover:text-red-400 hover:bg-zinc-800'
                                                            : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                                                    }`}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    {/* Bottom-anchored Creator Footer (clean separation from form rows) */}
                    <div className={`mt-auto pt-8 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${isDark ? 'border-zinc-800 text-zinc-500' : 'border-slate-200 text-slate-400'}`}>
                        <div className="flex flex-wrap items-center gap-2">
                            <span>
                                Aura AI v{CURRENT_APP_VERSION} · Built by{' '}
                                <a href="https://rehan.hindimea.com/" target="_blank" rel="noreferrer" className="text-sky-600 hover:underline font-medium">
                                    Rehan
                                </a>{' '}
                                · Data Scientist &amp; ML Engineer (
                                <a href="https://glyiq.com/" target="_blank" rel="noreferrer" className="text-sky-600 hover:underline font-medium">
                                    GlyIQ
                                </a>
                                )
                            </span>
                            <UpdateCheckerButton isDark={isDark} />
                        </div>
                        <div className="flex items-center gap-3">
                            <a href="https://github.com/rehann2412" target="_blank" rel="noreferrer" className="hover:text-sky-600 transition-colors" title="GitHub">GitHub</a>
                            <a href="https://www.linkedin.com/in/2412-rehan/" target="_blank" rel="noreferrer" className="hover:text-sky-600 transition-colors" title="LinkedIn">LinkedIn</a>
                            <a href="https://x.com/rehan_2412" target="_blank" rel="noreferrer" className="hover:text-sky-600 transition-colors" title="X">X</a>
                            <a href="https://github.com/Rehann2412/aura-ai" target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 font-medium hover:underline">
                                Contribute
                            </a>
                        </div>
                    </div>
                </div>
                </div>
            </main>
        </div>
    );
};

export default SettingsWindow;
