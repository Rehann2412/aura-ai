import React from 'react';
import { ShieldAlert } from 'lucide-react';

const ConfirmationPopup = ({ request, onConfirm, onDeny }) => {
    if (!request) return null;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-zinc-950/35 backdrop-blur-xs animate-fade-in">
            <div className="relative w-full max-w-md p-6 bg-white border border-zinc-200 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.16)] text-zinc-900">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
                        <ShieldAlert size={20} />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-zinc-900">
                            Authorization Required
                        </h2>
                        <p className="text-xs text-zinc-500">
                            Aura is requesting permission to run a tool
                        </p>
                    </div>
                </div>

                <div className="mb-6 space-y-3">
                    <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">Function</div>
                        <div className="font-mono text-sm font-semibold text-zinc-900">{request.tool}</div>
                    </div>

                    <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">Parameters</div>
                        <pre className="text-xs text-zinc-700 font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
                            {JSON.stringify(request.args, null, 2)}
                        </pre>
                    </div>
                </div>

                <div className="flex gap-2.5">
                    <button
                        onClick={onDeny}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 font-medium text-xs transition-colors"
                    >
                        Deny
                    </button>
                    <button
                        onClick={onConfirm}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 font-medium text-xs transition-colors"
                    >
                        Authorize
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmationPopup;
