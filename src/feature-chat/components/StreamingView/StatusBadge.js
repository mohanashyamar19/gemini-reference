import React from 'react';
import { Badge } from "../../../components/ui/badge";
import { Loader2, BrainCircuit, Code, Glasses, CheckCircle, AlertTriangle } from "lucide-react";
import { cn } from "../../../lib/utils";

const ICON_MAP = {
    thinking: { Icon: Loader2, color: 'text-orange-600', variant: 'secondary' },
    planning: { Icon: BrainCircuit, color: 'text-purple-600', variant: 'secondary' },
    coding: { Icon: Code, color: 'text-teal-600', variant: 'secondary' },
    reviewing: { Icon: Glasses, color: 'text-yellow-600', variant: 'secondary' },
    success: { Icon: CheckCircle, color: 'text-emerald-600', variant: 'default' },
    warning: { Icon: AlertTriangle, color: 'text-red-600', variant: 'destructive' },
    neutral: { Icon: Loader2, color: 'text-slate-600', variant: 'outline' }
};

export function StatusBadge({ status, type = "neutral" }) {
    if (!status) return null;

    const { Icon, color, variant } = ICON_MAP[type] || ICON_MAP.neutral;
    const isActive = ['thinking', 'planning', 'coding', 'reviewing'].includes(type);

    return (
        <Badge
            variant={variant}
            className={cn(
                "flex items-center gap-2 px-3 py-1.5 my-2",
                "backdrop-blur-sm bg-white/80 border-slate-200 shadow-sm"
            )}
        >
            <Icon
                className={cn(
                    "h-4 w-4",
                    color,
                    isActive && "animate-spin"
                )}
            />
            <span className="text-xs font-semibold">{status}</span>
        </Badge>
    );
}
