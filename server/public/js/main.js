import { loadGuardrailsData, initGuardrailsSettings } from './guardrailsSettings.js';
import { loadTasksData, initTaskSettings } from './taskSettings.js';
import { loadEnvironmentData, initEnvironmentSettings } from './environmentSettings.js';

document.addEventListener('DOMContentLoaded', () => {
    // Initialize Sub-modules
    initTaskSettings();
    initGuardrailsSettings();
    initEnvironmentSettings();

    // Tab Switching Logic
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => {
            const tabNames = ['tasks', 'guardrails', 'environment'];
            switchTab(tabNames[index]);
        });
    });

    // Load initial tab data
    loadTasksData();
});

function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    const tabIndex = { tasks: 0, guardrails: 1, environment: 2 };
    const tabs = document.querySelectorAll('.tab');
    const contents = {
        tasks: document.getElementById('tasks-tab'),
        guardrails: document.getElementById('guardrails-tab'),
        environment: document.getElementById('environment-tab')
    };

    if (tabs[tabIndex[tabName]]) tabs[tabIndex[tabName]].classList.add('active');
    if (contents[tabName]) contents[tabName].classList.add('active');

    // Lazy load data on tab switch
    if (tabName === 'guardrails') loadGuardrailsData();
    if (tabName === 'tasks') loadTasksData();
    if (tabName === 'environment') loadEnvironmentData();
}
