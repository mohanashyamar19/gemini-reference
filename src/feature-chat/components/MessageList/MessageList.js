import React, { useEffect, useRef } from 'react';
import { UserMessage, AssistantMessage, SystemMessage } from '../Message';
import '../../../shared/styles/design-tokens.css';

export function MessageList({ messages }) {
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    // Helper to format timestamp
    const formatTimestamp = (date) => {
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return date.toLocaleDateString();
    };

    return (
        <div
            className="flex-1 overflow-y-auto p-6 bg-white"
            style={{ fontFamily: 'var(--chat-font-sans)' }}
            ref={scrollRef}
        >
            {messages.map((message, index) => {
                const timestamp = message.timestamp ? formatTimestamp(new Date(message.timestamp)) : null;

                if (message.role === 'user') {
                    return (
                        <UserMessage
                            key={index}
                            content={message.content}
                            timestamp={timestamp}
                        />
                    );
                } else if (message.role === 'system' || message.role === 'error') {
                    return (
                        <SystemMessage
                            key={index}
                            content={message.content}
                            type={message.role === 'error' ? 'error' : 'info'}
                        />
                    );
                } else {
                    return (
                        <AssistantMessage
                            key={index}
                            content={message.content}
                            timestamp={timestamp}
                        />
                    );
                }
            })}
        </div>
    );
}
