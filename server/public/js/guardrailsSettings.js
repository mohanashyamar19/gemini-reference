import { showStatus } from './utils.js';

const grStatusEl = document.getElementById("gr-status");
const validatorsListEl = document.getElementById("validators-list");
const globalToggle = document.getElementById("global-guardrails-toggle");

let grConfig = {};
let hubValidators = [];

export async function loadGuardrailsData() {
    try {
        // Fetch config
        const cfgRes = await fetch('/api/settings/guardrails');
        const cfgData = await cfgRes.json();
        grConfig = cfgData;

        // Sync global toggle
        if (globalToggle) globalToggle.checked = grConfig.enabled;

        // Fetch hub validators
        const hubRes = await fetch('/api/settings/guardrails/hub/validators');
        const hubData = await hubRes.json();
        hubValidators = hubData.validators;

        renderValidators();

    } catch (error) {
        console.error("Failed to load guardrails data", error);
        if (grStatusEl) {
            grStatusEl.className = "status error";
            grStatusEl.textContent = "Failed to load configuration";
        }
    }
}

function renderValidators() {
    if (!validatorsListEl) return;

    validatorsListEl.innerHTML = hubValidators.map(v => {
        const installed = grConfig.validators[v.id]?.installed;
        const enabled = grConfig.validators[v.id]?.enabled;

        return `
        <div class="validator-item" data-id="${v.id}">
            <div class="validator-info">
                <h4>${v.name}</h4>
                <p>${v.description}</p>
            </div>
            <div>
                ${!installed ?
                `<button class="install-btn" data-action="install" data-id="${v.id}">📥 Install</button>` :
                `<label class="toggle-switch">
                        <input type="checkbox" data-action="toggle" data-id="${v.id}" ${enabled ? 'checked' : ''}>
                        <span class="slider"></span>
                     </label>`
            }
            </div>
        </div>
        `;
    }).join("");
}

// Event Delegation for Validators List
if (validatorsListEl) {
    validatorsListEl.addEventListener('click', async (e) => {
        const target = e.target;
        const action = target.dataset.action;
        const id = target.dataset.id;

        if (action === 'install') {
            await installValidator(id, target);
        }
    });

    validatorsListEl.addEventListener('change', async (e) => {
        const target = e.target;
        const action = target.dataset.action;
        const id = target.dataset.id;

        if (action === 'toggle') {
            await toggleValidator(id, target.checked);
        }
    });
}

// Global Toggle
if (globalToggle) {
    globalToggle.addEventListener('change', async (e) => {
        const enabled = e.target.checked;
        try {
            await fetch('/api/settings/guardrails/toggle', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled })
            });
            showStatus("gr-status", enabled ? "Guardrails enabled" : "Guardrails disabled", "success");
        } catch (error) {
            showStatus("gr-status", "Failed to toggle", "error");
            e.target.checked = !enabled; // Revert
        }
    });
}

async function toggleValidator(id, enabled) {
    try {
        await fetch(`/api/settings/guardrails/validator/${id}/toggle`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled })
        });
        if (grConfig.validators[id]) {
            grConfig.validators[id].enabled = enabled;
        }
    } catch (error) {
        showStatus("gr-status", "Failed to update validator", "error");
    }
}

async function installValidator(id, btn) {
    if (btn) {
        btn.disabled = true;
        btn.textContent = "⏳ Installing...";
    }
    showStatus("gr-status", `Installing ${id}... This may take a moment.`, "info");

    try {
        const res = await fetch(`/api/settings/guardrails/validator/${id}/install`, {
            method: 'POST'
        });
        const data = await res.json();

        if (data.success) {
            // Update local state
            if (!grConfig.validators[id]) grConfig.validators[id] = {};
            grConfig.validators[id].installed = true;
            grConfig.validators[id].enabled = true; // Auto-enable on install

            showStatus("gr-status", `${id} installed successfully!`, "success");
            renderValidators();
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        showStatus("gr-status", `Installation failed: ${error.message}`, "error");
        if (btn) {
            btn.disabled = false;
            btn.textContent = "📥 Install";
        }
    }
}

export function initGuardrailsSettings() {
    // No longer managing Hub token here - it's in the Environment tab
}
