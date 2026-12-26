import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Command, CornerDownLeft, Search } from 'lucide-react';

const CommandPalette = ({ isOpen, onClose, actions }) => {
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef(null);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return actions;
        return actions.filter(
            (a) =>
                a.label.toLowerCase().includes(q) ||
                (a.category && a.category.toLowerCase().includes(q))
        );
    }, [query, actions]);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [isOpen]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query]);

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
        } else if (e.key === 'Enter' && filtered[selectedIndex]) {
            e.preventDefault();
            filtered[selectedIndex].onSelect();
            onClose();
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    onClick={onClose}
                    className="fixed inset-0 z-[250] bg-zinc-950/25 backdrop-blur-xs flex items-start justify-center pt-24 px-4"
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.97, y: -8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97, y: -8 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.18)] overflow-hidden"
                    >
                        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-100">
                            <Search size={15} className="text-zinc-400 shrink-0" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Type a command or developer prompt..."
                                className="flex-1 bg-transparent text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none"
                            />
                            <span className="text-[10px] font-medium text-zinc-400 border border-zinc-200 rounded px-1.5 py-0.5">
                                ESC
                            </span>
                        </div>

                        <div className="max-h-72 overflow-y-auto p-1.5">
                            {filtered.length === 0 ? (
                                <div className="py-8 text-center text-xs text-zinc-400">
                                    No matching commands
                                </div>
                            ) : (
                                filtered.map((action, idx) => {
                                    const Icon = action.icon || Command;
                                    const active = idx === selectedIndex;
                                    return (
                                        <button
                                            key={action.id}
                                            type="button"
                                            onMouseEnter={() => setSelectedIndex(idx)}
                                            onClick={() => {
                                                action.onSelect();
                                                onClose();
                                            }}
                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                                                active ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <Icon size={14} className={active ? 'text-zinc-900' : 'text-zinc-400'} />
                                                <span className="font-medium">{action.label}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {action.category && (
                                                    <span className="text-[10px] text-zinc-400">{action.category}</span>
                                                )}
                                                {active && <CornerDownLeft size={12} className="text-zinc-400" />}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default CommandPalette;
