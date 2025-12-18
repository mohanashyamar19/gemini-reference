import React, { useEffect, useRef } from 'react';

export function CodeViewer({ code, isTyping = true }) {
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [code]);

    if (!code) return null;

    return (
        <div className="mt-4 rounded-xl overflow-hidden shadow-2xl border border-slate-300 animate-in fade-in duration-500">
            {/* VS Code-style header */}
            <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-slate-700 to-slate-800 border-b border-slate-600">
                <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-400 transition-colors cursor-pointer" />
                    <div className="w-3 h-3 rounded-full bg-yellow-500 hover:bg-yellow-400 transition-colors cursor-pointer" />
                    <div className="w-3 h-3 rounded-full bg-green-500 hover:bg-green-400 transition-colors cursor-pointer" />
                </div>
                <span className="text-xs text-slate-300 font-mono">generated_script.js</span>
            </div>

            {/* Code content */}
            <div
                ref={scrollRef}
                className="bg-slate-900 p-4 max-h-[400px] overflow-y-auto"
            >
                <pre className="text-sm font-mono leading-relaxed text-slate-100">
                    {code}
                    {isTyping && (
                        <span className="inline-block w-0.5 h-4 bg-gradient-to-b from-blue-400 to-teal-400 ml-0.5 align-text-bottom animate-pulse" />
                    )}
                </pre>
            </div>
        </div>
    );
}
