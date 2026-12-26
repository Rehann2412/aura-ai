import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

const THEME_COLORS = {
    cyan: { primary: '14, 165, 233', hex: '#0ea5e9', text: 'text-zinc-900', badge: 'text-sky-700 border-sky-200 bg-sky-50' },
    emerald: { primary: '16, 185, 129', hex: '#10b981', text: 'text-zinc-900', badge: 'text-emerald-700 border-emerald-200 bg-emerald-50' },
    violet: { primary: '139, 92, 246', hex: '#8b5cf6', text: 'text-zinc-900', badge: 'text-violet-700 border-violet-200 bg-violet-50' },
    amber: { primary: '245, 158, 11', hex: '#f59e0b', text: 'text-zinc-900', badge: 'text-amber-700 border-amber-200 bg-amber-50' },
};

const Visualizer = ({ audioData, isListening, statusLabel, intensity = 0, width = 260, height = 260, accent = 'cyan' }) => {
    const canvasRef = useRef(null);
    const intensityRef = useRef(intensity);
    const isListeningRef = useRef(isListening);
    const accentRef = useRef(accent);

    useEffect(() => {
        intensityRef.current = intensity;
        isListeningRef.current = isListening;
        accentRef.current = accent;
    }, [audioData, intensity, isListening, accent]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        let animationId;

        const draw = () => {
            const w = canvas.width;
            const h = canvas.height;
            const cx = w / 2;
            const cy = h / 2;
            const t = Date.now() / 1000;

            const palette = THEME_COLORS[accentRef.current] || THEME_COLORS.cyan;
            const currentIntensity = intensityRef.current;
            const listening = isListeningRef.current;

            const baseRadius = Math.min(w, h) * 0.28;
            const pulse = listening ? currentIntensity * 28 : Math.sin(t * 2) * 3;
            const r = baseRadius + pulse;

            ctx.clearRect(0, 0, w, h);

            const grad = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.4);
            grad.addColorStop(0, `rgba(${palette.primary}, ${listening ? 0.22 : 0.12})`);
            grad.addColorStop(0.65, `rgba(${palette.primary}, 0.04)`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * (listening ? 0.55 : 0.2));
            ctx.beginPath();
            ctx.setLineDash([5, 8]);
            ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${palette.primary}, ${listening ? 0.45 : 0.25})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();

            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${palette.primary}, ${listening ? 0.9 : 0.6})`;
            ctx.lineWidth = listening ? 3 : 2;
            ctx.stroke();

            animationId = requestAnimationFrame(draw);
        };

        draw();
        return () => cancelAnimationFrame(animationId);
    }, [width, height]);

    const palette = THEME_COLORS[accent] || THEME_COLORS.cyan;

    return (
        <div className="relative" style={{ width, height }}>
            <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none select-none gap-1.5">
                <motion.div
                    animate={{ scale: isListening ? [1, 1.05, 1] : 1 }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className={`font-display font-bold tracking-[0.22em] ${palette.text}`}
                    style={{ fontSize: Math.min(width, height) * 0.11 }}
                >
                    AURA
                </motion.div>
                <span className={`text-[10px] font-medium tracking-wider uppercase px-2 py-0.5 rounded-full border ${palette.badge}`}>
                    {statusLabel || (isListening ? 'Listening' : 'Standby')}
                </span>
            </div>
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
};

export default Visualizer;
