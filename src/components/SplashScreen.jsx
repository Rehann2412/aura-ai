import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import AuraLogo from './AuraLogo';

const SplashScreen = ({ onComplete }) => {
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    useEffect(() => {
        const timer = setTimeout(() => {
            onCompleteRef.current && onCompleteRef.current();
        }, 1500);
        return () => clearTimeout(timer);
    }, []);

    return (
        <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={() => onCompleteRef.current && onCompleteRef.current()}
            className="fixed inset-0 z-[200] bg-white dark:bg-[#141416] flex flex-col items-center justify-center select-none cursor-pointer"
        >
            <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className="flex flex-col items-center gap-3"
            >
                <AuraLogo size={76} animated />
                <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5, duration: 0.35 }}
                    className="flex flex-col items-center gap-1"
                >
                    <span className="font-display font-bold text-lg tracking-tight text-zinc-950 dark:text-white">
                        Aura AI
                    </span>
                    <span className="text-[11px] font-medium tracking-widest uppercase text-zinc-400">
                        Local Companion
                    </span>
                </motion.div>
            </motion.div>
        </motion.div>
    );
};

export default SplashScreen;
