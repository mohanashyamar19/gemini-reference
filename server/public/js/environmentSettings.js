import { showStatus } from './utils.js';

let envVars = {};

const envListEl = document.getElementById('env-list');
const refreshEnvBtn = document.getElementById('refresh-env');
const saveEnvBtn = document.getElementById('save-env');
const addEnvBtn = document.getElementById('add-env');
const newEnvKeyEl = document.getElementById('new-env-key');
const newEnvValueEl = document.getElementById('new-env-value');
const exportBtn = document.getElementById('export-settings');
const importBtn = document.getElementById('import-settings');
const importFileEl = document.getElementById('import-file');

export async function loadEnvironmentData() {
    await loadEnvVariables();
}

async function loadEnvVariables() {
    if (!envListEl) return;

    try {
        const res = await fetch('/api/settings/env');
        const data = await res.json();
        envVars = data.env || {};
        renderEnvVars();
    } catch (error) {
        envListEl.innerHTML = '<div style="color:#ef4444">Failed to load</div>';
    }
}

function renderEnvVars() {
    if (!envListEl) return;

    const entries = Object.entries(envVars);

    if (entries.length === 0) {
        envListEl.innerHTML = '<div style="color:rgba(255,255,255,0.5); font-size:12px">No variables configured</div>';
        return;
    }

    envListEl.innerHTML = entries.map(([key, value]) => {
        const isSecret = key.includes('KEY') || key.includes('TOKEN') || key.includes('SECRET');
        return `
        <div class="env-item-edit" data-key="${key}">
            <span class="env-key">${key}</span>
            <div class="env-value-row">
                <input type="${isSecret ? 'password' : 'text'}" 
                       class="env-value-input" 
                       data-key="${key}" 
                       value="${value || ''}"
                       placeholder="${isSecret ? '(hidden - enter new value to change)' : 'value'}">
                <button class="delete-btn" data-key="${key}" title="Delete">🗑️</button>
            </div>
        </div>
        `;
    }).join('');

    // Add delete handlers
    envListEl.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const key = e.target.dataset.key;
            if (confirm(`Delete ${key}?`)) {
                delete envVars[key];
                renderEnvVars();
            }
        });
    });

    // Track changes
    envListEl.querySelectorAll('.env-value-input').forEach(input => {
        input.addEventListener('change', (e) => {
            const key = e.target.dataset.key;
            envVars[key] = e.target.value;
        });
    });
}

export function initEnvironmentSettings() {
    // Refresh Env
    if (refreshEnvBtn) {
        refreshEnvBtn.addEventListener('click', loadEnvVariables);
    }

    // Add new variable
    if (addEnvBtn && newEnvKeyEl && newEnvValueEl) {
        addEnvBtn.addEventListener('click', () => {
            const key = newEnvKeyEl.value.trim().toUpperCase();
            const value = newEnvValueEl.value;

            if (!key) {
                showStatus('environment-status', 'Enter a variable name', 'error');
                return;
            }

            envVars[key] = value;
            renderEnvVars();

            // Clear inputs
            newEnvKeyEl.value = '';
            newEnvValueEl.value = '';

            showStatus('environment-status', `Added ${key} - click Save to persist`, 'info');
        });
    }

    // Save all env vars
    if (saveEnvBtn) {
        saveEnvBtn.addEventListener('click', async () => {
            saveEnvBtn.disabled = true;
            saveEnvBtn.textContent = 'Saving...';

            // Collect current values from inputs
            envListEl.querySelectorAll('.env-value-input').forEach(input => {
                const key = input.dataset.key;
                if (input.value) { // Only update if value provided
                    envVars[key] = input.value;
                }
            });

            try {
                const res = await fetch('/api/settings/env', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ env: envVars })
                });
                const data = await res.json();

                if (data.success) {
                    showStatus('environment-status', '✓ Environment saved! Restart server to apply.', 'success');
                    await loadEnvVariables(); // Reload to show updated values
                } else {
                    throw new Error(data.error);
                }
            } catch (error) {
                showStatus('environment-status', '✗ ' + error.message, 'error');
            }

            saveEnvBtn.disabled = false;
            saveEnvBtn.textContent = '💾 Save All Changes';
        });
    }

    // Export Settings
    if (exportBtn) {
        exportBtn.addEventListener('click', async () => {
            try {
                const res = await fetch('/api/settings/export');
                const data = await res.json();

                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `excel-agent-settings-${new Date().toISOString().split('T')[0]}.json`;
                a.click();
                URL.revokeObjectURL(url);

                showStatus('environment-status', '✓ Settings exported!', 'success');
            } catch (error) {
                showStatus('environment-status', '✗ Export failed', 'error');
            }
        });
    }

    // Import Settings
    if (importBtn && importFileEl) {
        importBtn.addEventListener('click', () => importFileEl.click());

        importFileEl.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            try {
                const text = await file.text();
                const settings = JSON.parse(text);

                const res = await fetch('/api/settings/import', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(settings)
                });
                const data = await res.json();

                if (data.success) {
                    showStatus('environment-status', '✓ Settings imported! Restart to apply.', 'success');
                    loadEnvironmentData();
                } else {
                    throw new Error(data.error);
                }
            } catch (error) {
                showStatus('environment-status', '✗ Import failed: ' + error.message, 'error');
            }

            importFileEl.value = '';
        });
    }
}
