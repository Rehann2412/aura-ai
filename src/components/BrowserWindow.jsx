import React, { useEffect, useRef } from 'react';
import { Globe, X, ArrowUp } from 'lucide-react';

const BrowserWindow = ({ imageSrc, logs, onClose, socket }) => {
    const [input, setInput] = React.useState('');
    const logsEndRef = useRef(null);

    useEffect(() => {
        if (logsEndRef.current) {
            logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs]);

    const handleSend = () => {
        if (!input.trim()) return;
        if (socket) {
            socket.emit('prompt_web_agent', { prompt: input });
        }
        setInput('');
    };

    return (
        <div className="w-full h-full relative bg-white rounded-xl overflow-hidden flex flex-col border border-zinc-200 shadow-xl text-zinc-900">
            <div data-drag-handle className="h-9 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between px-3 shrink-0 cursor-grab active:cursor-grabbing">
                <div className="flex items-center gap-2 text-zinc-800 text-xs font-semibold">
                    <Globe size={14} className="text-sky-600" />
                    <span>Web Agent</span>
                </div>
                <button onClick={onClose} className="hover:bg-zinc-200/70 text-zinc-400 hover:text-zinc-800 p-1 rounded-md transition-colors">
                    <X size={14} />
                </button>
            </div>

            <div className="flex-1 relative bg-zinc-950 flex items-center justify-center overflow-hidden">
                {imageSrc ? (
                    <img
                        src={`data:image/jpeg;base64,${imageSrc}`}
                        alt="Browser View"
                        className="max-w-full max-h-full object-contain"
                    />
                ) : (
                    <div className="text-zinc-400 text-xs">Waiting for browser stream...</div>
                )}
            </div>

            <div className="h-11 bg-white border-t border-zinc-200 flex items-center px-3 gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Tell Web Agent where to navigate..."
                    className="flex-1 bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-400"
                />
                <button
                    onClick={handleSend}
                    className="p-1.5 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors"
                >
                    <ArrowUp size={13} />
                </button>
            </div>
        </div>
    );
};

export default BrowserWindow;
