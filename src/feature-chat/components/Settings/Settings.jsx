import React, { useState, useEffect } from 'react';
import styles from './Settings.module.css';
import Logger from '../../shared/Logger';

const NS = 'Settings';

export function Settings({ isOpen, onClose }) {
    const [settings, setSettings] = useState({
        llmProvider: '',
        llmModel: '',
        geminiApiKey: '',
        deepseekApiKey: '',
        openrouterApiKey: '',
    });

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);

    // Load current settings
    useEffect(() => {
        if (isOpen) {
            loadSettings();
        }
    }, [isOpen]);

    const loadSettings = async () => {
        try {
            const response = await fetch('http://localhost:4000/api/settings');
            const data = await response.json();
            setSettings(data);
        } catch (error) {
            Logger.error(NS, 'Failed to load settings', { error: error.message });
            setMessage({ type: 'error', text: 'Failed to load settings' });
        }
    };

    const handleSave = async () => {
        setLoading(true);
        setMessage(null);

        try {
            const response = await fetch('http://localhost:4000/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings),
            });

            const data = await response.json();

            if (response.ok) {
                setMessage({ type: 'success', text: data.message });
                Logger.info(NS, 'Settings saved successfully');
            } else {
                throw new Error(data.error || 'Failed to save settings');
            }
        } catch (error) {
            Logger.error(NS, 'Failed to save settings', { error: error.message });
            setMessage({ type: 'error', text: error.message });
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>⚙️ LLM Settings</h2>
                    <button className={styles.closeBtn} onClick={onClose}>×</button>
                </div>

                <div className={styles.content}>
                    {message && (
                        <div className={`${styles.message} ${styles[message.type]}`}>
                            {message.text}
                        </div>
                    )}

                    <div className={styles.section}>
                        <label>Provider</label>
                        <select
                            value={settings.llmProvider}
                            onChange={(e) => setSettings({ ...settings, llmProvider: e.target.value })}
                        >
                            <option value="">Select Provider</option>
                            <option value="gemini">Google Gemini</option>
                            <option value="deepseek">DeepSeek</option>
                            <option value="openrouter">OpenRouter</option>
                        </select>
                    </div>

                    <div className={styles.section}>
                        <label>Model Name</label>
                        <input
                            type="text"
                            value={settings.llmModel}
                            onChange={(e) => setSettings({ ...settings, llmModel: e.target.value })}
                            placeholder="e.g. gemini-2.0-flash-exp, deepseek-reasoner"
                        />
                        <small>Enter the exact model ID for your chosen provider</small>
                    </div>

                    {settings.llmProvider === 'gemini' && (
                        <div className={styles.section}>
                            <label>Gemini API Key</label>
                            <input
                                type="password"
                                value={settings.geminiApiKey}
                                onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                                placeholder={settings.geminiApiKey === '***SET***' ? 'Already configured' : 'Enter API key'}
                            />
                        </div>
                    )}

                    {settings.llmProvider === 'deepseek' && (
                        <div className={styles.section}>
                            <label>DeepSeek API Key</label>
                            <input
                                type="password"
                                value={settings.deepseekApiKey}
                                onChange={(e) => setSettings({ ...settings, deepseekApiKey: e.target.value })}
                                placeholder={settings.deepseekApiKey === '***SET***' ? 'Already configured' : 'Enter API key'}
                            />
                        </div>
                    )}

                    {settings.llmProvider === 'openrouter' && (
                        <div className={styles.section}>
                            <label>OpenRouter API Key</label>
                            <input
                                type="password"
                                value={settings.openrouterApiKey}
                                onChange={(e) => setSettings({ ...settings, openrouterApiKey: e.target.value })}
                                placeholder={settings.openrouterApiKey === '***SET***' ? 'Already configured' : 'Enter API key'}
                            />
                        </div>
                    )}
                </div>

                <div className={styles.footer}>
                    <button
                        className={styles.saveBtn}
                        onClick={handleSave}
                        disabled={loading}
                    >
                        {loading ? 'Saving...' : 'Save Settings'}
                    </button>
                    <button className={styles.cancelBtn} onClick={onClose}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
