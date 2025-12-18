import React from 'react';
import { Button } from "../../../components/ui/button";
import { Card, CardContent } from "../../../components/ui/card";
import { Play, Copy, RotateCcw, Code2, Loader2 } from "lucide-react";

export function ExecutionControl({ code, onRun, onCopy, onRetry, isRunning }) {
    const handleCopy = () => {
        if (code) {
            navigator.clipboard.writeText(code);
            // Could show toast notification here
            onCopy?.();
        }
    };

    return (
        <Card className="mt-8 border-2 border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 shadow-lg animate-in zoom-in-95 duration-300">
            <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-full bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center shadow-md">
                            <Code2 className="h-6 w-6 text-white" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg text-slate-900">Ready to Execute</h3>
                            <p className="text-sm text-slate-600">
                                Review code and choose action
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2">
                    <Button
                        onClick={onRun}
                        disabled={isRunning}
                        className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-xl transition-all"
                        size="lg"
                    >
                        {isRunning ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Executing...
                            </>
                        ) : (
                            <>
                                <Play className="mr-2 h-4 w-4" />
                                Execute in Excel
                            </>
                        )}
                    </Button>

                    <Button
                        variant="outline"
                        onClick={handleCopy}
                        disabled={!code}
                        className="gap-2 hover:bg-gray-100"
                    >
                        <Copy className="h-4 w-4" />
                        Copy Code
                    </Button>

                    <Button
                        variant="outline"
                        onClick={onRetry}
                        disabled={isRunning}
                        className="gap-2 hover:bg-gray-100"
                    >
                        <RotateCcw className="h-4 w-4" />
                        Retry
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
