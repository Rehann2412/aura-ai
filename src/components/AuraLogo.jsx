import React from 'react';
import { motion } from 'framer-motion';

const AuraLogo = ({ size = 28, animated = false, className = '' }) => {
    if (animated) {
        return (
            <svg
                width={size}
                height={size}
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className={`shrink-0 text-zinc-950 dark:text-white ${className}`}
                aria-label="Aura AI Logo"
            >
                <motion.path
                    d="M32 32C26.5 22.5 14 20.5 10.5 28.5C7 36.5 14.5 46 23.5 41.5C27.5 39.5 30 35.5 32 32C34 28.5 36.5 24.5 40.5 22.5C49.5 18 57 27.5 53.5 35.5C50 43.5 37.5 41.5 32 32Z"
                    stroke="currentColor"
                    strokeWidth="5.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.3, 1, 1] }}
                    transition={{ duration: 1.15, ease: 'easeInOut' }}
                />
                <motion.circle
                    cx="49"
                    cy="14"
                    r="3.2"
                    fill="currentColor"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: [0, 1.35, 1], opacity: 1 }}
                    transition={{ delay: 0.65, duration: 0.45, ease: 'easeOut' }}
                />
            </svg>
        );
    }

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`shrink-0 text-zinc-950 dark:text-white transition-transform duration-300 hover:scale-110 ${className}`}
            aria-label="Aura AI Logo"
        >
            <path
                d="M32 32C26.5 22.5 14 20.5 10.5 28.5C7 36.5 14.5 46 23.5 41.5C27.5 39.5 30 35.5 32 32Z"
                stroke="currentColor"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.82"
            />
            <path
                d="M32 32C37.5 41.5 50 43.5 53.5 35.5C57 27.5 49.5 18 40.5 22.5C36.5 24.5 34 28.5 32 32Z"
                stroke="currentColor"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                d="M23.5 41.5C28.5 39 35.5 25 40.5 22.5"
                stroke="currentColor"
                strokeWidth="5.2"
                strokeLinecap="round"
            />
            <circle cx="49" cy="14" r="3.2" fill="currentColor" />
        </svg>
    );
};

export default AuraLogo;
