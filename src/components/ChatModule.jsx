import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
    ArrowUp,
    AudioLines,
    BookOpen,
    Box,
    Check,
    ChevronDown,
    Code2,
    Copy,
    Cpu,
    ExternalLink,
    Eye,
    FileText,
    Globe,
    Languages,
    Lightbulb,
    Mic,
    MicOff,
    Monitor,
    Paperclip,
    Play,
    Plus,
    Printer,
    RotateCw,
    Sparkles,
    Square,
    Maximize2,
    Minimize2,
    Video,
    VideoOff,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import AuraLogo from './AuraLogo';

const QUICK_CHIPS = [
    { label: 'Analyze Screen', icon: Monitor, prompt: 'Look at my screen and help me with what I am working on.', screen: true },
    { label: 'Explain Code', icon: Code2, prompt: 'Explain the code visible on my screen concisely.', screen: true },
    { label: 'Debug Error', icon: Sparkles, prompt: 'Identify any error on my screen and give me the exact fix.', screen: true },
    { label: 'Learn', icon: BookOpen, prompt: 'Teach me a useful programming concept with a short example.', screen: false },
    { label: 'System Check', icon: Cpu, prompt: 'Give me a quick system status summary.', screen: false },
    { label: 'Hindi / Hinglish', icon: Languages, prompt: 'Mujhe Hindi ya Hinglish me batao aap meri kya help kar sakte ho?', screen: false },
];

const RUNNABLE_LANGS = new Set(['html', 'htm', 'svg', 'css', 'js', 'javascript']);

const buildPreviewDoc = (lang, code) => {
    const l = (lang || '').toLowerCase();
    const looksLikeHtml = l === 'html' || l === 'htm' || /<!doctype html>|<html[\s>]/i.test(code);
    if (looksLikeHtml) return code;
    if (l === 'svg' || code.trim().startsWith('<svg')) {
        return `<!doctype html><html><body style="margin:16px;display:flex;justify-content:center;align-items:center;background:#fff;font-family:sans-serif">${code}</body></html>`;
    }
    if (l === 'css') {
        return `<!doctype html><html><head><style>${code}</style></head><body style="margin:16px;font-family:sans-serif"><h3>CSS Preview</h3><p>Sample paragraph</p><button>Sample Button</button><div class="box">Box</div></body></html>`;
    }
    // JavaScript / JS console runner
    return `<!doctype html><html><body style="margin:0;padding:12px;background:#0f172a;color:#e2e8f0;font-family:ui-monospace,monospace;font-size:12px">
<div style="color:#38bdf8;margin-bottom:6px;font-weight:600">JS Console Output:</div>
<pre id="out" style="margin:0;white-space:pre-wrap;line-height:1.5"></pre>
<script>
const out = document.getElementById('out');
const write = (tag, args) => {
  const line = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ');
  out.textContent += (tag ? tag + ' ' : '') + line + '\\n';
};
console.log = (...a) => write('', a);
console.warn = (...a) => write('[warn]', a);
console.error = (...a) => write('[error]', a);
try {
  const res = (function(){\n${code}\n})();
  if (res !== undefined) write('=>', [res]);
  if (!out.textContent) out.textContent = '(Executed successfully with no console output)';
} catch (err) {
  write('[Exception]', [err && err.message ? err.message : err]);
}
</script></body></html>`;
};

const CodeBlock = ({ lang, code }) => {
    const [copied, setCopied] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [expanded, setExpanded] = useState(false);

    const isRunnable = RUNNABLE_LANGS.has((lang || '').toLowerCase()) || /<!doctype html>|<html[\s>]/i.test(code);

    const handleCopy = () => {
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const previewDoc = showPreview ? buildPreviewDoc(lang, code) : '';

    return (
        <div className="my-2.5 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-950 text-zinc-100">
            <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 border-b border-zinc-800 text-[10px] text-zinc-400 font-mono">
                <span>{lang || 'code'}</span>
                <div className="flex items-center gap-2.5">
                    {isRunnable && (
                        <button
                            type="button"
                            onClick={() => setShowPreview((v) => !v)}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                                showPreview
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                            }`}
                        >
                            {showPreview ? <X size={10} /> : <Play size={10} fill="currentColor" />}
                            <span>{showPreview ? 'Close Preview' : 'Run'}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="flex items-center gap-1 text-zinc-300 hover:text-white transition-colors"
                    >
                        {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                </div>
            </div>
            <pre className="p-3 text-xs font-mono overflow-x-auto leading-relaxed max-h-80">
                <code>{code}</code>
            </pre>
            {showPreview && (
                <div className="border-t border-zinc-800 bg-white">
                    <div className="flex items-center justify-between px-3 py-1 bg-zinc-100 border-b border-zinc-200 text-[10px] text-zinc-600 font-medium">
                        <span>Live Sandboxed Preview</span>
                        <button
                            type="button"
                            onClick={() => setExpanded(true)}
                            className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700"
                        >
                            <Maximize2 size={10} />
                            <span>Expand</span>
                        </button>
                    </div>
                    <iframe
                        title="Live Code Preview"
                        sandbox="allow-scripts"
                        srcDoc={previewDoc}
                        className="w-full h-72 border-0 bg-white"
                    />
                </div>
            )}
            {expanded && (
                <div className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-xs flex items-center justify-center p-6">
                    <div className="w-full max-w-5xl h-[85vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-zinc-200">
                        <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-700 font-medium">
                            <span>Live Preview ({lang || 'code'})</span>
                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200 text-zinc-600"
                            >
                                <Minimize2 size={13} />
                                <span>Close</span>
                            </button>
                        </div>
                        <iframe
                            title="Expanded Live Code Preview"
                            sandbox="allow-scripts"
                            srcDoc={previewDoc}
                            className="flex-1 w-full border-0 bg-white"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

const renderInline = (line) => {
    const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)]+\)|https?:\/\/[^\s)>\]"]+)/g);
    return tokens.map((tok, i) => {
        if (tok.startsWith('`') && tok.endsWith('`')) {
            return (
                <code
                    key={i}
                    className="px-1.5 py-0.5 mx-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-mono text-[12px]"
                >
                    {tok.slice(1, -1)}
                </code>
            );
        }
        if (tok.startsWith('**') && tok.endsWith('**')) {
            return <strong key={i} className="font-semibold text-zinc-900 dark:text-white">{tok.slice(2, -2)}</strong>;
        }
        const mdLink = tok.match(/^\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)]+)\)$/);
        if (mdLink) {
            return (
                <a
                    key={i}
                    href={mdLink[2]}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                >
                    {mdLink[1]}
                </a>
            );
        }
        if (/^https?:\/\//.test(tok)) {
            const cleanUrl = tok.replace(/[.,;!?]+$/, '');
            const trailing = tok.slice(cleanUrl.length);
            return (
                <React.Fragment key={i}>
                    <a
                        href={cleanUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-600 dark:text-sky-400 hover:underline font-medium break-all"
                    >
                        {cleanUrl}
                    </a>
                    {trailing}
                </React.Fragment>
            );
        }
        return <span key={i}>{tok}</span>;
    });
};

const CreatorConnectCard = () => (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[11px]">
        <a
            href="https://rehan.hindimea.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-zinc-700 dark:text-zinc-200 hover:text-sky-600 font-medium transition-colors"
        >
            <Globe size={12} />
            <span>Portfolio</span>
            <ExternalLink size={10} className="opacity-60" />
        </a>
        <a
            href="https://github.com/rehann2412"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium transition-colors"
        >
            <Code2 size={12} />
            <span>GitHub</span>
        </a>
        <a
            href="https://www.linkedin.com/in/2412-rehan/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-zinc-700 dark:text-zinc-200 hover:text-sky-600 font-medium transition-colors"
        >
            <span>in</span>
            <span>LinkedIn</span>
        </a>
        <a
            href="https://x.com/rehan_2412"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium transition-colors"
        >
            <span>𝕏</span>
            <span>@rehan_2412</span>
        </a>
        <a
            href="https://github.com/Rehann2412/aura-ai"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-medium transition-colors"
        >
            <Sparkles size={11} />
            <span>Contribute to Aura AI</span>
        </a>
    </div>
);

const MessageContent = ({ text }) => {
    if (!text) return null;
    const parts = text.split(/(```[\s\S]*?```)/g);

    return (
        <div className="space-y-1.5">
            {parts.map((part, idx) => {
                if (part.startsWith('```') && part.endsWith('```')) {
                    const inner = part.slice(3, -3);
                    const firstNewline = inner.indexOf('\n');
                    const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
                    const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
                    return <CodeBlock key={idx} lang={lang} code={code} />;
                }
                const lines = part.split('\n');
                return (
                    <div key={idx} className="space-y-1">
                        {lines.map((line, lIdx) => {
                            if (line.startsWith('### ')) {
                                return <h4 key={lIdx} className="text-sm font-semibold text-zinc-900 pt-1">{renderInline(line.slice(4))}</h4>;
                            }
                            if (line.startsWith('## ')) {
                                return <h3 key={lIdx} className="text-base font-semibold text-zinc-900 pt-1">{renderInline(line.slice(3))}</h3>;
                            }
                            if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
                                return (
                                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                                        <span className="mt-1.5 w-1 h-1 rounded-full bg-zinc-400 shrink-0" />
                                        <div>{renderInline(line.trim().slice(2))}</div>
                                    </div>
                                );
                            }
                            if (!line.trim()) {
                                return <div key={lIdx} className="h-1.5" />;
                            }
                            return <div key={lIdx}>{renderInline(line)}</div>;
                        })}
                    </div>
                );
            })}
        </div>
    );
};

const CopyMessageButton = ({ text }) => {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            onClick={() => {
                navigator.clipboard.writeText(text || '');
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
            }}
            title="Copy response"
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 px-1.5 py-0.5 rounded hover:bg-zinc-100 transition-colors"
        >
            {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
    );
};

const BINARY_DOC_EXTS = /\.(pdf|docx|doc|xlsx|xls|stl|obj|zip)$/i;

const readFileAsAttachment = (file) =>
    new Promise((resolve) => {
        const isImage = file.type.startsWith('image/');
        const isBinaryDoc = BINARY_DOC_EXTS.test(file.name || '');
        const reader = new FileReader();
        reader.onload = () => {
            if (isImage || isBinaryDoc) {
                const result = String(reader.result || '');
                const b64 = result.includes(',') ? result.split(',')[1] : result;
                resolve({ name: file.name, type: file.type || 'application/octet-stream', data_b64: b64 });
            } else {
                resolve({
                    name: file.name,
                    type: file.type || 'text/plain',
                    text: String(reader.result || ''),
                });
            }
        };
        if (isImage || isBinaryDoc) {
            reader.readAsDataURL(file);
        } else {
            reader.readAsText(file);
        }
    });

const ChatModule = ({
    messages,
    inputValue,
    setInputValue,
    handleSend,
    attachments = [],
    setAttachments,
    activeLocalModel = 'auto',
    availableModels = ['qwen2.5vl:3b'],
    onSelectModel,
    onToggleVoiceMode,
    isVideoOn,
    isScreenWatchEnabled,
    isWebSearchEnabled = false,
    onToggleWebSearch,
    availableSkills = [],
    activeSkill = '',
    onSelectSkill,
    selectedWindow,
    onSelectWindow,
    openWindows = [],
    onRequestWindows,
    isThinking,
    streamingText = '',
    isSpeakEnabled = false,
    onToggleSpeak,
    isLiveTalkEnabled = false,
    liveTalkStatus = 'stopped',
    onToggleLiveTalk,
    onSpeakText,
    onStopGeneration,
    onRegenerate,
    screenPreview,
    onRequestScreenPreview,
    onToggleVideo,
    onToggleScreenWatch,
    onOpenScreenSharePicker,
    onQuickRun,
    onOpenSettings,
    onToggleCad,
    onTogglePrinter,
    onToggleBrowser,
    onToggleKasa,
}) => {
    const messagesEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const textareaRef = useRef(null);
    const composerWrapperRef = useRef(null);
    const [showPreview, setShowPreview] = useState(false);
    const [showToolsMenu, setShowToolsMenu] = useState(false);
    const [showModelMenu, setShowModelMenu] = useState(false);
    const [showWindowMenu, setShowWindowMenu] = useState(false);
    const [pendingScreenPrompt, setPendingScreenPrompt] = useState('');
    const [isDraggingFile, setIsDraggingFile] = useState(false);
    const [lightboxSrc, setLightboxSrc] = useState(null);
    const [slashActiveIdx, setSlashActiveIdx] = useState(0);
    const [slashDismissed, setSlashDismissed] = useState(false);

    const slashMatch = useMemo(() => {
        if (!inputValue || !inputValue.startsWith('/')) return null;
        return inputValue.match(/^\/([a-z0-9_-]*)$/i);
    }, [inputValue]);

    const slashQuery = slashMatch ? slashMatch[1].toLowerCase() : '';

    const filteredSlashSkills = useMemo(() => {
        if (!slashMatch || !availableSkills.length) return [];
        if (!slashQuery) return availableSkills;
        return availableSkills.filter((sk) => {
            const id = (sk.id || '').toLowerCase();
            const name = (sk.name || '').toLowerCase();
            const desc = (sk.description || '').toLowerCase();
            return id.includes(slashQuery) || name.includes(slashQuery) || desc.includes(slashQuery);
        });
    }, [slashMatch, slashQuery, availableSkills]);

    const showSlashMenu = Boolean(slashMatch) && !slashDismissed && filteredSlashSkills.length > 0;

    useEffect(() => {
        setSlashActiveIdx(0);
        if (!slashMatch) setSlashDismissed(false);
    }, [slashQuery, slashMatch]);

    const handleSelectSlashSkill = (skillId) => {
        if (onSelectSkill) onSelectSkill(skillId);
        setInputValue('');
        setSlashDismissed(false);
        setSlashActiveIdx(0);
        requestAnimationFrame(() => textareaRef.current?.focus());
    };

    useEffect(() => {
        const onGlobalKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
                e.preventDefault();
                fileInputRef.current?.click();
            }
                if (e.key === 'Escape') {
                setShowToolsMenu(false);
                setShowModelMenu(false);
                setShowWindowMenu(false);
                setSlashDismissed(true);
            }
        };
        const onDocClick = (e) => {
            if (composerWrapperRef.current && !composerWrapperRef.current.contains(e.target)) {
                setShowToolsMenu(false);
                setShowModelMenu(false);
                setShowWindowMenu(false);
            }
        };
        window.addEventListener('keydown', onGlobalKey);
        document.addEventListener('mousedown', onDocClick);
        return () => {
            window.removeEventListener('keydown', onGlobalKey);
            document.removeEventListener('mousedown', onDocClick);
        };
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isThinking, streamingText]);

    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    }, [inputValue]);

    const triggerSubmit = () => {
        if (!inputValue.trim() && attachments.length === 0) return;
        handleSend({ key: 'Enter', shiftKey: false, preventDefault: () => {} });
    };

    const handleFilesSelected = async (fileList) => {
        if (!fileList || !fileList.length || !setAttachments) return;
        const parsed = await Promise.all(Array.from(fileList).slice(0, 5).map(readFileAsAttachment));
        setAttachments((prev) => [...prev, ...parsed].slice(0, 5));
    };

    const handlePaste = async (e) => {
        const items = e.clipboardData?.items;
        if (!items || !setAttachments) return;
        const imageFiles = [];
        for (const item of items) {
            if (item.type && item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) {
                    const named = new File([file], file.name || `screenshot-${Date.now()}.png`, { type: file.type });
                    imageFiles.push(named);
                }
            }
        }
        if (imageFiles.length > 0) {
            e.preventDefault();
            await handleFilesSelected(imageFiles);
        }
    };

    const visibleMessages = messages.filter((m) => m.sender !== 'System');
    const isEmpty = visibleMessages.length === 0 && !isThinking && !streamingText;
    const isGenerating = Boolean(isThinking || streamingText);

    const composer = (
        <div ref={composerWrapperRef} className="w-full max-w-2xl relative">
            {/* Active Context Chips */}
            {(isScreenWatchEnabled || isWebSearchEnabled || activeSkill || isLiveTalkEnabled || isSpeakEnabled) && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {activeSkill && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-medium">
                            <Sparkles size={11} />
                            <span>/{activeSkill}</span>
                            {onSelectSkill && (
                                <button type="button" onClick={() => onSelectSkill('')} className="text-amber-500 hover:text-amber-800 dark:hover:text-amber-200">
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                    )}
                    {isWebSearchEnabled && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-medium">
                            <Globe size={11} />
                            <span>Web Search ON</span>
                            {onToggleWebSearch && (
                                <button type="button" onClick={onToggleWebSearch} className="text-indigo-500 hover:text-indigo-800 dark:hover:text-indigo-200">
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                    )}
                    {isScreenWatchEnabled && (
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
                            <span className="max-w-[180px] truncate">{selectedWindow || 'Full Screen'}</span>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!showPreview && onRequestScreenPreview) onRequestScreenPreview();
                                    setShowPreview(!showPreview);
                                }}
                                className="flex items-center gap-1 text-sky-700 dark:text-sky-300 hover:underline"
                            >
                                <Eye size={11} />
                                <span>{showPreview ? 'Hide' : 'Preview'}</span>
                            </button>
                            <button type="button" onClick={onToggleScreenWatch} className="text-sky-500 hover:text-sky-800">
                                <X size={12} />
                            </button>
                        </div>
                    )}
                    {isLiveTalkEnabled && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-medium">
                            <Mic size={11} className="animate-pulse" />
                            <span>{liveTalkStatus === 'transcribing' ? 'Hearing...' : liveTalkStatus === 'loading' ? 'Loading Whisper...' : 'Live Talk ON'}</span>
                        </div>
                    )}
                    {isSpeakEnabled && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
                            <Volume2 size={11} />
                            <span>Voice Reply ON</span>
                        </div>
                    )}
                </div>
            )}

            {showPreview && isScreenWatchEnabled && screenPreview && (
                <div className="mb-2 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-950 shadow-lg max-w-xs">
                    <img
                        src={`data:image/jpeg;base64,${screenPreview}`}
                        alt="Captured Screen Context"
                        onClick={() => setLightboxSrc(`data:image/jpeg;base64,${screenPreview}`)}
                        className="w-full h-auto object-contain cursor-zoom-in"
                    />
                </div>
            )}

            {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                    {attachments.map((att, idx) =>
                        att.type?.startsWith('image/') && att.data_b64 ? (
                            <div key={`${att.name}-${idx}`} className="relative group">
                                <img
                                    src={`data:${att.type};base64,${att.data_b64}`}
                                    alt={att.name}
                                    onClick={() => setLightboxSrc(`data:${att.type};base64,${att.data_b64}`)}
                                    className="w-14 h-14 object-cover rounded-xl border border-zinc-200 dark:border-zinc-700 shadow-2xs cursor-zoom-in hover:opacity-90 transition-opacity"
                                />
                                <button
                                    type="button"
                                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-zinc-900 text-white flex items-center justify-center shadow"
                                    title="Remove image"
                                >
                                    <X size={10} />
                                </button>
                            </div>
                        ) : (
                            <div
                                key={`${att.name}-${idx}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-200"
                            >
                                <FileText size={12} className="text-zinc-500" />
                                <span className="max-w-[160px] truncate">{att.name}</span>
                                <button
                                    type="button"
                                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                                    className="text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        )
                    )}
                </div>
            )}

            {/* ChatGPT-Style Single-Row Pill Composer (SS 2 & SS 3) */}
            <div className="relative">
                {/* Slash-Command Skill Autocomplete Popup */}
                {showSlashMenu && (
                    <div
                        role="listbox"
                        aria-label="Aura AI Skills"
                        className="absolute left-0 right-0 bottom-full mb-2 z-50 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 shadow-[0_12px_32px_rgba(0,0,0,0.12)] overflow-hidden"
                    >
                        <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900">
                            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                <Sparkles size={12} className="text-amber-500" />
                                Skills — kya karwana hai?
                            </span>
                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                                ↑↓ · Enter · Esc
                            </span>
                        </div>
                        <div className="max-h-60 overflow-y-auto py-1">
                            {filteredSlashSkills.map((sk, idx) => {
                                const isHighlighted = idx === slashActiveIdx;
                                const isSelected = activeSkill === sk.id;
                                return (
                                    <button
                                        key={sk.id}
                                        type="button"
                                        role="option"
                                        aria-selected={isHighlighted}
                                        onMouseEnter={() => setSlashActiveIdx(idx)}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleSelectSlashSkill(sk.id);
                                        }}
                                        className={`w-full text-left px-3 py-2 flex items-start justify-between gap-3 transition-colors ${
                                            isHighlighted
                                                ? 'bg-sky-50 dark:bg-sky-950/50'
                                                : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/70'
                                        }`}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                                    /{sk.id}
                                                </span>
                                                {isSelected && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 font-medium">
                                                        Active
                                                    </span>
                                                )}
                                            </div>
                                            {sk.description && (
                                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                                    {sk.description}
                                                </p>
                                            )}
                                        </div>
                                        <span className={`text-[10px] shrink-0 mt-0.5 ${isHighlighted ? 'text-sky-600 dark:text-sky-400 font-medium' : 'text-zinc-400'}`}>
                                            Use
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                    }}
                />
                <div className="flex items-center gap-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 shadow-[0_2px_14px_rgba(0,0,0,0.04)] px-2.5 py-2 transition-all focus-within:border-sky-400 dark:focus-within:border-sky-500">
                    {/* + Menu Trigger */}
                    <button
                        type="button"
                        onClick={() => {
                            setShowModelMenu(false);
                            setShowWindowMenu(false);
                            setShowToolsMenu((v) => !v);
                        }}
                        title="Add files & companion tools"
                        aria-label="Add files and tools"
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            showToolsMenu
                                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600'
                                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                    >
                        <Plus size={18} />
                    </button>

                    {/* Input */}
                    <textarea
                        ref={textareaRef}
                        rows={1}
                        value={inputValue}
                        onChange={(e) => {
                            setSlashDismissed(false);
                            setInputValue(e.target.value);
                        }}
                        onPaste={handlePaste}
                        onKeyDown={(e) => {
                            if (showSlashMenu) {
                                if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setSlashActiveIdx((prev) => (prev + 1) % filteredSlashSkills.length);
                                    return;
                                }
                                if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setSlashActiveIdx((prev) => (prev - 1 + filteredSlashSkills.length) % filteredSlashSkills.length);
                                    return;
                                }
                                if (e.key === 'Enter' || e.key === 'Tab') {
                                    e.preventDefault();
                                    const chosen = filteredSlashSkills[slashActiveIdx] || filteredSlashSkills[0];
                                    if (chosen) handleSelectSlashSkill(chosen.id);
                                    return;
                                }
                                if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setSlashDismissed(true);
                                    return;
                                }
                            }
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                triggerSubmit();
                            }
                        }}
                        placeholder="Ask Aura... (type / for skills)"
                        className="flex-1 min-w-0 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none py-1 resize-none max-h-32 leading-snug"
                    />

                    {/* Right Controls: Web Search + Model Pill + Mic + Voice/Send */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        {onToggleWebSearch && (
                            <button
                                type="button"
                                onClick={onToggleWebSearch}
                                title={isWebSearchEnabled ? 'Disable Live Web Search' : 'Enable Live Web Search (DuckDuckGo)'}
                                aria-label="Toggle Live Web Search"
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                                    isWebSearchEnabled
                                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                                        : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                            >
                                <Globe size={15} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setShowToolsMenu(false);
                                setShowWindowMenu(false);
                                setShowModelMenu((v) => !v);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors"
                            title="Select Ollama Model"
                        >
                            <span>{activeLocalModel === 'auto' ? 'Auto' : activeLocalModel}</span>
                            <ChevronDown size={12} className="text-zinc-400" />
                        </button>

                        <button
                            type="button"
                            onClick={onToggleLiveTalk}
                            title={isLiveTalkEnabled ? 'Stop Live Talk' : 'Hands-Free Live Talk'}
                            aria-label="Live Talk Microphone"
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                                isLiveTalkEnabled
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600'
                                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                        >
                            {isLiveTalkEnabled ? <Mic size={16} className="animate-pulse" /> : <MicOff size={16} />}
                        </button>

                        {isGenerating ? (
                            <button
                                type="button"
                                onClick={onStopGeneration}
                                className="w-8 h-8 rounded-full bg-sky-600 text-white hover:bg-sky-700 flex items-center justify-center transition-colors shadow-xs"
                                title="Stop generating"
                            >
                                <Square size={12} fill="currentColor" />
                            </button>
                        ) : inputValue.trim() || attachments.length > 0 ? (
                            <button
                                type="button"
                                onClick={triggerSubmit}
                                className="w-8 h-8 rounded-full bg-sky-600 text-white hover:bg-sky-700 flex items-center justify-center transition-colors shadow-xs"
                                title="Send"
                            >
                                <ArrowUp size={16} />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={onToggleVoiceMode}
                                className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center transition-colors shadow-xs"
                                title="Voice Orb Mode"
                            >
                                <AudioLines size={15} />
                            </button>
                        )}
                    </div>
                </div>

                {/* SS 2: Model Selector Dropdown (Auto + Installed Ollama Models) */}
                {showModelMenu && (
                    <div
                        className={`absolute right-10 z-50 w-64 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-xl p-1.5 text-xs ${
                            isEmpty ? 'top-full mt-2' : 'bottom-full mb-2'
                        }`}
                    >
                        <div className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400">
                            Models ({availableModels.length + 1})
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                onSelectModel && onSelectModel('auto');
                                setShowModelMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-left"
                        >
                            <div>
                                <div className="font-medium">Auto</div>
                                <div className="text-[11px] text-zinc-400">Best local model for task</div>
                            </div>
                            {activeLocalModel === 'auto' && <Check size={14} className="text-sky-600 shrink-0" />}
                        </button>
                        {availableModels.map((modelName) => (
                            <button
                                key={modelName}
                                type="button"
                                onClick={() => {
                                    onSelectModel && onSelectModel(modelName);
                                    setShowModelMenu(false);
                                }}
                                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-left"
                            >
                                <div className="min-w-0">
                                    <div className="font-medium truncate">{modelName}</div>
                                    <div className="text-[11px] text-zinc-400">
                                        {modelName.includes('vl') ? 'Vision + Chat (Ollama)' : 'Local Chat (Ollama)'}
                                    </div>
                                </div>
                                {activeLocalModel === modelName && <Check size={14} className="text-sky-600 shrink-0" />}
                            </button>
                        ))}
                    </div>
                )}

                {/* SS 3: Rich Full-Width "+" Menu (Never overlaps composer!) */}
                {showToolsMenu && (
                    <div
                        className={`absolute left-0 right-0 z-50 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-xl p-2 text-xs max-h-[38vh] overflow-y-auto custom-scrollbar ${
                            isEmpty ? 'top-full mt-2' : 'bottom-full mb-2'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                fileInputRef.current?.click();
                                setShowToolsMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <Paperclip size={15} className="text-zinc-500 shrink-0" />
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Add photos &amp; files</span>
                                <span className="text-zinc-400 truncate">Upload from computer</span>
                            </div>
                            <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono text-zinc-500 shrink-0">Ctrl+U</kbd>
                        </button>

                        <button
                            type="button"
                            onClick={() => { onToggleWebSearch && onToggleWebSearch(); setShowToolsMenu(false); }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <Globe size={15} className="text-indigo-600 shrink-0" />
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Web Search</span>
                                <span className="text-zinc-400 truncate">Live DuckDuckGo search (no API key)</span>
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${isWebSearchEnabled ? 'bg-indigo-50 text-indigo-600' : 'text-zinc-400'}`}>
                                {isWebSearchEnabled ? 'ON' : 'OFF'}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { onToggleScreenWatch(); setShowToolsMenu(false); }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <Monitor size={15} className="text-sky-600 shrink-0" />
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Screen Watch</span>
                                <span className="text-zinc-400 truncate">Analyze your active screen</span>
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${isScreenWatchEnabled ? 'bg-sky-50 text-sky-600' : 'text-zinc-400'}`}>
                                {isScreenWatchEnabled ? 'ON' : 'OFF'}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setShowToolsMenu(false);
                                if (onOpenScreenSharePicker) {
                                    onOpenScreenSharePicker('');
                                } else {
                                    if (onRequestWindows) onRequestWindows();
                                    setShowWindowMenu(true);
                                }
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <Eye size={15} className="text-indigo-500 shrink-0" />
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Pick App Window</span>
                                <span className="text-zinc-400 truncate">Focus on a specific window</span>
                            </div>
                            <ChevronDown size={13} className="text-zinc-400 shrink-0" />
                        </button>

                        <button
                            type="button"
                            onClick={() => { onToggleSpeak(); setShowToolsMenu(false); }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                {isSpeakEnabled ? <Volume2 size={15} className="text-emerald-600 shrink-0" /> : <VolumeX size={15} className="text-emerald-500 shrink-0" />}
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Voice Reply (Ava/Swara)</span>
                                <span className="text-zinc-400 truncate">Speak answers aloud</span>
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${isSpeakEnabled ? 'bg-emerald-50 text-emerald-600' : 'text-zinc-400'}`}>
                                {isSpeakEnabled ? 'ON' : 'OFF'}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { onToggleVideo(); setShowToolsMenu(false); }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition-colors"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                {isVideoOn ? <Video size={15} className="text-violet-600 shrink-0" /> : <VideoOff size={15} className="text-violet-500 shrink-0" />}
                                <span className="font-medium text-zinc-800 dark:text-zinc-100">Camera &amp; Gestures</span>
                                <span className="text-zinc-400 truncate">Air-mouse &amp; webcam</span>
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${isVideoOn ? 'bg-violet-50 text-violet-600' : 'text-zinc-400'}`}>
                                {isVideoOn ? 'ON' : 'OFF'}
                            </span>
                        </button>

                        <div className="my-1.5 border-t border-zinc-100 dark:border-zinc-800" />

                        <button type="button" onClick={() => { onToggleCad && onToggleCad(); setShowToolsMenu(false); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                            <Box size={15} className="text-sky-500 shrink-0" />
                            <span className="font-medium text-zinc-800 dark:text-zinc-100">3D CAD Studio</span>
                            <span className="text-zinc-400 truncate">Generate 3D prototypes</span>
                        </button>
                        <button type="button" onClick={() => { onTogglePrinter && onTogglePrinter(); setShowToolsMenu(false); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                            <Printer size={15} className="text-amber-500 shrink-0" />
                            <span className="font-medium text-zinc-800 dark:text-zinc-100">3D Printer</span>
                            <span className="text-zinc-400 truncate">Discover &amp; print STL models</span>
                        </button>
                        <button type="button" onClick={() => { onToggleBrowser && onToggleBrowser(); setShowToolsMenu(false); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                            <Globe size={15} className="text-blue-500 shrink-0" />
                            <span className="font-medium text-zinc-800 dark:text-zinc-100">Web Agent</span>
                            <span className="text-zinc-400 truncate">Automate browser tasks</span>
                        </button>
                        <button type="button" onClick={() => { onToggleKasa && onToggleKasa(); setShowToolsMenu(false); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                            <Lightbulb size={15} className="text-yellow-500 shrink-0" />
                            <span className="font-medium text-zinc-800 dark:text-zinc-100">Smart Home</span>
                            <span className="text-zinc-400 truncate">Control Kasa smart devices</span>
                        </button>

                        {availableSkills.length > 0 && (
                            <>
                                <div className="my-1.5 border-t border-zinc-100 dark:border-zinc-800" />
                                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                    Skills (or type /skill-name)
                                </div>
                                {availableSkills.map((sk) => {
                                    const selected = activeSkill === sk.id;
                                    return (
                                        <button
                                            key={sk.id}
                                            type="button"
                                            onClick={() => {
                                                onSelectSkill && onSelectSkill(sk.id);
                                                setShowToolsMenu(false);
                                            }}
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors ${
                                                selected
                                                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Sparkles size={13} className="text-amber-500 shrink-0" />
                                                <span className="font-medium truncate">/{sk.name}</span>
                                                <span className="text-zinc-400 truncate">{sk.description}</span>
                                            </div>
                                            {selected && <Check size={13} className="shrink-0" />}
                                        </button>
                                    );
                                })}
                            </>
                        )}
                    </div>
                )}

                {/* App Window Picker Popover */}
                {showWindowMenu && (
                    <div
                        className={`absolute left-0 z-50 w-72 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-xl p-1.5 text-xs ${
                            isEmpty ? 'top-full mt-2' : 'bottom-full mb-2'
                        }`}
                    >
                        <div className="flex items-center justify-between px-2.5 py-1.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Share Screen or App</span>
                            <button type="button" onClick={() => setShowWindowMenu(false)} className="text-zinc-400 hover:text-zinc-700"><X size={12} /></button>
                        </div>
                        <div className="max-h-52 overflow-y-auto">
                            <button
                                type="button"
                                onClick={() => {
                                    onSelectWindow && onSelectWindow('');
                                    if (!isScreenWatchEnabled) onToggleScreenWatch();
                                    setShowWindowMenu(false);
                                    if (pendingScreenPrompt && onQuickRun) {
                                        const p = pendingScreenPrompt;
                                        setPendingScreenPrompt('');
                                        onQuickRun(p, true, '');
                                    }
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg truncate ${!selectedWindow ? 'bg-sky-50 dark:bg-sky-950/60 font-medium text-sky-700 dark:text-sky-300' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'}`}
                            >
                                Full Screen (Primary Display)
                            </button>
                            {openWindows.map((winTitle) => (
                                <button
                                    key={winTitle}
                                    type="button"
                                    onClick={() => {
                                        onSelectWindow && onSelectWindow(winTitle);
                                        if (!isScreenWatchEnabled) onToggleScreenWatch();
                                        setShowWindowMenu(false);
                                        if (pendingScreenPrompt && onQuickRun) {
                                            const p = pendingScreenPrompt;
                                            setPendingScreenPrompt('');
                                            onQuickRun(p, true, winTitle);
                                        }
                                    }}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg truncate ${selectedWindow === winTitle ? 'bg-sky-50 dark:bg-sky-950/60 font-medium text-sky-700 dark:text-sky-300' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'}`}
                                >
                                    {winTitle}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Category / Quick Chips Below Composer (hidden while + menu is open) */}
            {isEmpty && !showToolsMenu && (
                <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                    {QUICK_CHIPS.map((chip) => {
                        const Icon = chip.icon;
                        return (
                            <button
                                key={chip.label}
                                type="button"
                                onClick={() => {
                                    if (chip.screen && !isScreenWatchEnabled) {
                                        if (onOpenScreenSharePicker) {
                                            onOpenScreenSharePicker(chip.prompt);
                                        } else {
                                            setPendingScreenPrompt(chip.prompt);
                                            if (onRequestWindows) onRequestWindows();
                                            setShowToolsMenu(false);
                                            setShowModelMenu(false);
                                            setShowWindowMenu(true);
                                        }
                                        return;
                                    }
                                    if (onQuickRun) {
                                        onQuickRun(chip.prompt, chip.screen);
                                    } else {
                                        setInputValue(chip.prompt);
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-zinc-100/90 dark:bg-zinc-800/80 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium transition-colors"
                            >
                                <Icon size={13} className="text-zinc-500 dark:text-zinc-400" />
                                <span>{chip.label}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );

    const dropHandlers = {
        onDragOver: (e) => {
            e.preventDefault();
            setIsDraggingFile(true);
        },
        onDragLeave: () => setIsDraggingFile(false),
        onDrop: (e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            handleFilesSelected(e.dataTransfer.files);
        },
    };

    if (isEmpty) {
        return (
            <div {...dropHandlers} className={`flex-1 flex flex-col items-center justify-center w-full h-full px-6 pb-8 transition-colors ${isDraggingFile ? 'bg-sky-50/40' : ''}`}>
                <h2 className="font-display text-[26px] font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight mb-6 text-center">
                    What can I help with?
                </h2>
                {composer}
                {lightboxSrc && (
                    <div onClick={() => setLightboxSrc(null)} className="fixed inset-0 z-[300] bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-6 animate-fade-in">
                        <button type="button" onClick={() => setLightboxSrc(null)} className="absolute top-5 right-5 p-2 rounded-full bg-white/90 text-zinc-900 hover:bg-white shadow-lg">
                            <X size={18} />
                        </button>
                        <img src={lightboxSrc} alt="Full preview" onClick={(e) => e.stopPropagation()} className="max-w-[90vw] max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/10" />
                    </div>
                )}
            </div>
        );
    }

    return (
        <div {...dropHandlers} className={`flex-1 flex flex-col items-center justify-between w-full h-full px-6 py-5 overflow-hidden transition-colors ${isDraggingFile ? 'bg-sky-50/40' : ''}`}>
            <div className="w-full max-w-2xl flex-1 overflow-y-auto scrollbar-hide space-y-5 pr-1">
                {visibleMessages.map((msg, i) => {
                    const isUser = msg.sender === 'You' || msg.sender === 'User';
                    const isLastAssistant = !isUser && i === visibleMessages.length - 1 && !isGenerating;

                    if (isUser) {
                        return (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.15 }}
                                className="flex justify-end"
                            >
                                <div className="rounded-2xl bg-zinc-100 text-zinc-900 px-4 py-2.5 text-sm leading-relaxed max-w-lg whitespace-pre-wrap space-y-2">
                                    {Array.isArray(msg.images) && msg.images.length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {msg.images.map((src, imgIdx) => (
                                                <img
                                                    key={imgIdx}
                                                    src={src}
                                                    alt="Attached"
                                                    onClick={() => setLightboxSrc(src)}
                                                    className="max-w-[200px] max-h-40 object-cover rounded-xl border border-zinc-200 cursor-zoom-in hover:opacity-90 transition-opacity"
                                                />
                                            ))}
                                        </div>
                                    )}
                                    {msg.text && <div>{msg.text}</div>}
                                </div>
                            </motion.div>
                        );
                    }

                    return (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.15 }}
                            className="flex items-start gap-3 group"
                        >
                            <AuraLogo size={28} className="mt-0.5 rounded-full" />
                            <div className="flex-1 min-w-0">
                                <div className="text-sm text-zinc-800 dark:text-zinc-100 leading-relaxed pt-0.5">
                                    <MessageContent text={msg.text} />
                                    {(() => {
                                        const prevUser = i > 0 ? visibleMessages[i - 1] : null;
                                        const askedAboutCreator = prevUser && /(who\s+(built|created|made|is\s+rehan)|rehan\s+(kon|kaun|koun|who)|about\s+rehan|creator|kon\s+banaya|kisne\s+banaya|kaun\s+banaya|tumko\s+banaya|portfolio|contribute)/i.test(prevUser.text || '');
                                        const hasCreatorLink = /(rehan\.hindimea\.com|rehann2412|glyiq)/i.test(msg.text || '');
                                        return (askedAboutCreator || hasCreatorLink) ? <CreatorConnectCard /> : null;
                                    })()}
                                </div>
                                <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <CopyMessageButton text={msg.text} />
                                    {onSpeakText && (
                                        <button
                                            type="button"
                                            onClick={() => onSpeakText(msg.text)}
                                            title="Read aloud"
                                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 px-1.5 py-0.5 rounded hover:bg-zinc-100 transition-colors"
                                        >
                                            <Volume2 size={12} />
                                            <span>Listen</span>
                                        </button>
                                    )}
                                    {isLastAssistant && onRegenerate && (
                                        <button
                                            type="button"
                                            onClick={onRegenerate}
                                            title="Regenerate response"
                                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 px-1.5 py-0.5 rounded hover:bg-zinc-100 transition-colors"
                                        >
                                            <RotateCw size={11} />
                                            <span>Regenerate</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    );
                })}

                {streamingText ? (
                    <div className="flex items-start gap-3">
                        <AuraLogo size={28} className="mt-0.5 rounded-full" />
                        <div className="text-sm text-zinc-800 leading-relaxed flex-1 pt-0.5">
                            <MessageContent text={streamingText} />
                            <span className="inline-block w-1.5 h-4 bg-sky-500 ml-0.5 align-middle animate-pulse" />
                        </div>
                    </div>
                ) : isThinking && (
                    <div className="flex items-center gap-3 text-xs text-zinc-500">
                        <AuraLogo size={28} className="rounded-full animate-pulse" />
                        <span>{isScreenWatchEnabled ? 'Analyzing screen...' : 'Thinking...'}</span>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            <div className="w-full max-w-2xl mt-3 flex justify-center">
                {composer}
            </div>

            {lightboxSrc && (
                <div
                    onClick={() => setLightboxSrc(null)}
                    className="fixed inset-0 z-[300] bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-6 animate-fade-in"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxSrc(null)}
                        className="absolute top-5 right-5 p-2 rounded-full bg-white/90 text-zinc-900 hover:bg-white shadow-lg"
                        title="Close preview"
                    >
                        <X size={18} />
                    </button>
                    <img
                        src={lightboxSrc}
                        alt="Full preview"
                        onClick={(e) => e.stopPropagation()}
                        className="max-w-[90vw] max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/10"
                    />
                </div>
            )}
        </div>
    );
};

export default ChatModule;
