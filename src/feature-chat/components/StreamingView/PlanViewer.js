import React, { useState } from 'react';
import { Brain, Edit2, Play, CheckCircle2, PauseCircle, Loader2, X, Check } from "lucide-react";
import styles from './PlanViewer.module.css';
import { Button } from "../../../components/ui/button";

export function PlanViewer({
    plan,
    isWaitingForApproval,
    isStreaming,
    statusMessage = "",
    onApprove,
    onEdit,
    onReject,
    completedSteps = []
}) {
    // Ensure plan is always an array
    const planArray = React.useMemo(() => {
        if (!plan) return [];
        if (Array.isArray(plan)) return plan;
        if (typeof plan === 'string') {
            return plan.split('\n')
                .map(line => line.replace(/^\d+\.\s*/, '').trim())
                .filter(line => line.length > 0);
        }
        return [];
    }, [plan]);

    const [isEditing, setIsEditing] = useState(false);
    const [editedPlan, setEditedPlan] = useState(planArray);

    React.useEffect(() => {
        setEditedPlan(planArray);
    }, [planArray]);

    // Fallback: If status message says "approve" or "review", show buttons even if flag is missing
    const shouldShowApproval = isWaitingForApproval ||
        (statusMessage && (statusMessage.toLowerCase().includes('approve') || statusMessage.toLowerCase().includes('review')));

    if (planArray.length === 0) return null;

    const handleStepChange = (index, newValue) => {
        const updated = [...editedPlan];
        updated[index] = newValue;
        setEditedPlan(updated);
    };

    const handleApplyEdits = () => {
        if (onEdit) onEdit(editedPlan);
        setIsEditing(false);
    };

    return (
        <div className={styles.card}>
            {/* ... header and content ... */}
            <div className={styles.header}>
                <div className={styles.headerTitle}>
                    <Brain size={18} strokeWidth={2.5} />
                    <span>Implementation Plan</span>
                </div>
                {shouldShowApproval && !isEditing && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                        className="text-purple-600 hover:text-purple-700 hover:bg-purple-100 h-8 px-2"
                    >
                        <Edit2 size={14} className="mr-1.5" />
                        Edit
                    </Button>
                )}
            </div>

            <div className={styles.content}>
                <ul className={styles.stepList}>
                    {editedPlan.map((step, index) => (
                        <li key={index} className={styles.step}>
                            <span className={styles.stepNumber}>{index + 1}.</span>
                            <div className={styles.stepText}>
                                {isEditing ? (
                                    <input
                                        type="text"
                                        value={step}
                                        onChange={(e) => handleStepChange(index, e.target.value)}
                                        className={styles.editInput}
                                    />
                                ) : (
                                    <span style={{
                                        textDecoration: completedSteps.includes(index) ? 'line-through' : 'none',
                                        opacity: completedSteps.includes(index) ? 0.6 : 1
                                    }}>
                                        {step}
                                    </span>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            </div>

            {/* Footer Status / Actions */}
            {(shouldShowApproval || isStreaming || completedSteps.length < planArray.length) && (
                <div className={styles.actions}>
                    {shouldShowApproval || (!isStreaming && completedSteps.length < planArray.length) ? (
                        isEditing ? (
                            <>
                                <div className={styles.statusMessage}>
                                    Editing Plan...
                                </div>
                                <div className={styles.buttonGroup}>
                                    <Button size="sm" variant="ghost" onClick={() => {
                                        setEditedPlan(planArray);
                                        setIsEditing(false);
                                    }}>
                                        Cancel
                                    </Button>
                                    <Button size="sm" onClick={handleApplyEdits} className="bg-purple-600 hover:bg-purple-700 text-white">
                                        <Check size={14} className="mr-1.5" />
                                        Save
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className={styles.statusMessage}>
                                    {shouldShowApproval ? (
                                        <>
                                            <PauseCircle size={16} className="text-purple-600 mr-2" />
                                            <span>Plan ready for review.</span>
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={16} className="text-blue-600 mr-2" />
                                            <span>Plan generated.</span>
                                        </>
                                    )}
                                </div>
                                <div className={styles.buttonGroup}>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={onReject}
                                        className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                    >
                                        <X size={14} className="mr-1.5" />
                                        Reject
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={onApprove}
                                        className="bg-purple-600 hover:bg-purple-700 text-white shadow-sm"
                                    >
                                        <Play size={14} className="mr-1.5" />
                                        {shouldShowApproval ? "Approve" : "Execute Plan"}
                                    </Button>
                                </div>
                            </>
                        )
                    ) : (
                        /* Only show loader if streaming is active and NOT waiting/dormant */
                        <>
                            <Loader2 size={16} className={styles.loader} />
                            <span className="text-gray-500 ml-2">Generating plan...</span>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
