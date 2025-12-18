import { showStatus } from './utils.js';

let tasks = [];
let providers = [];
let availableModels = {};

const taskListEl = document.getElementById('task-list');
const saveTasksBtn = document.getElementById('save-tasks');
const taskStatusEl = document.getElementById('task-status');

export async function loadTasksData() {
    if (!taskListEl) return;

    try {
        const res = await fetch('/api/settings/tasks');
        const data = await res.json();

        tasks = data.tasks || [];
        providers = data.providers || [];
        availableModels = data.availableModels || {};

        renderTasks();
    } catch (error) {
        console.error('Failed to load tasks data', error);
        if (taskStatusEl) showStatus('task-status', 'Failed to load tasks', 'error');
    }
}

function renderTasks() {
    if (!taskListEl) return;

    taskListEl.innerHTML = tasks.map(task => {
        const currentProvider = task.currentConfig?.provider || task.defaultProvider;
        const currentModel = task.currentConfig?.model || task.defaultModel;
        const models = availableModels[currentProvider] || [];

        return `
        <div class="task-item" data-task-id="${task.id}">
            <div class="task-header">
                <span class="task-icon">${task.icon}</span>
                <span class="task-name">${task.name}</span>
                <span class="task-badge ${task.recommendation}">${task.recommendationText}</span>
            </div>
            <p class="task-description">${task.description}</p>
            <p class="task-help">${task.helpText}</p>
            
            <div class="task-selects">
                <select class="task-provider" data-task-id="${task.id}">
                    ${providers.map(p =>
            `<option value="${p.id}" ${p.id === currentProvider ? 'selected' : ''} ${!p.hasKey ? 'disabled' : ''}>
                            ${p.name} ${p.hasKey ? '✓' : '(no key)'}
                        </option>`
        ).join('')}
                </select>
                <select class="task-model" data-task-id="${task.id}">
                    ${models.map(m =>
            `<option value="${m}" ${m === currentModel ? 'selected' : ''}>${m}</option>`
        ).join('')}
                </select>
            </div>
        </div>
        `;
    }).join('');

    // Add event listeners for provider change
    taskListEl.querySelectorAll('.task-provider').forEach(select => {
        select.addEventListener('change', (e) => {
            const taskId = e.target.dataset.taskId;
            const newProvider = e.target.value;
            updateModelDropdown(taskId, newProvider);
        });
    });
}

function updateModelDropdown(taskId, provider) {
    const modelSelect = taskListEl.querySelector(`.task-model[data-task-id="${taskId}"]`);
    if (!modelSelect) return;

    const models = availableModels[provider] || [];
    modelSelect.innerHTML = models.map(m =>
        `<option value="${m}">${m}</option>`
    ).join('');
}

export function initTaskSettings() {
    if (!saveTasksBtn) return;

    saveTasksBtn.addEventListener('click', async () => {
        saveTasksBtn.disabled = true;
        saveTasksBtn.textContent = 'Saving...';

        try {
            // Collect all task configurations
            const configs = {};
            tasks.forEach(task => {
                const providerSelect = taskListEl.querySelector(`.task-provider[data-task-id="${task.id}"]`);
                const modelSelect = taskListEl.querySelector(`.task-model[data-task-id="${task.id}"]`);

                if (providerSelect && modelSelect) {
                    configs[task.id] = {
                        provider: providerSelect.value,
                        model: modelSelect.value
                    };
                }
            });

            const res = await fetch('/api/settings/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ configs })
            });

            const data = await res.json();

            if (data.success) {
                showStatus('task-status', '✓ Task configurations saved!', 'success');
            } else {
                throw new Error(data.error);
            }
        } catch (error) {
            showStatus('task-status', '✗ ' + error.message, 'error');
        }

        saveTasksBtn.disabled = false;
        saveTasksBtn.textContent = '💾 Save All Tasks';
    });
}
