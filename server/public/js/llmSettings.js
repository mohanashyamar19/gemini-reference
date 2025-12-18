import { showStatus } from './utils.js';

let providersData = {};

const providerEl = document.getElementById("provider");
const modelEl = document.getElementById("model");
const saveBtn = document.getElementById("save");
const refreshBtn = document.getElementById("refresh");
const statusEl = document.getElementById("status");
const currentEl = document.getElementById("current");
const modelCountEl = document.getElementById("modelCount");

function updateModels(currentModel) {
    const provider = providerEl.value;
    const data = providersData[provider];
    if (!data || !data.models.length) {
        modelEl.innerHTML = '<option value="">No models available</option>';
        modelCountEl.textContent = "";
        return;
    }
    modelEl.innerHTML = data.models.map(m =>
        `<option value="${m}" ${m === currentModel ? 'selected' : ''}>${m}</option>`
    ).join("");
    modelCountEl.textContent = `${data.models.length} models available`;
}

export async function loadSettings() {
    try {
        const res = await fetch("/api/settings");
        const data = await res.json();

        data.availableProviders.forEach(p => {
            providersData[p.id] = { models: p.models, hasKey: p.hasKey };
        });

        providerEl.innerHTML = data.availableProviders.map(p => {
            const badge = p.hasKey ? '✓' : '⚠️';
            return `<option value="${p.id}">${p.name} ${badge}</option>`;
        }).join("");

        providerEl.value = data.provider;
        updateModels(data.model);
        currentEl.innerHTML = `Current: <strong>${data.provider}</strong> / <strong>${data.model || "default"}</strong>`;
    } catch (err) {
        currentEl.innerHTML = `<span style="color:#ef4444">Failed to load settings</span>`;
    }
}

export function initLLMSettings() {
    // Event Listeners
    providerEl.addEventListener("change", () => updateModels());

    refreshBtn.addEventListener("click", async () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = "Loading...";
        try {
            const res = await fetch(`/api/settings/models/${providerEl.value}`);
            const data = await res.json();
            providersData[data.provider] = { models: data.models };
            updateModels();
        } catch (err) { console.error(err); }
        refreshBtn.disabled = false;
        refreshBtn.textContent = "🔄 Refresh";
    });

    saveBtn.addEventListener("click", async () => {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
        statusEl.className = "status";
        try {
            const res = await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ provider: providerEl.value, model: modelEl.value })
            });
            const data = await res.json();
            if (data.success) {
                statusEl.className = "status success";
                statusEl.textContent = "✓ Settings saved! Click Restart to apply.";
                currentEl.innerHTML = `Current: <strong>${data.provider}</strong> / <strong>${data.model}</strong>`;
            } else throw new Error(data.error);
        } catch (err) {
            statusEl.className = "status error";
            statusEl.textContent = "✗ " + err.message;
        }
        saveBtn.disabled = false;
        saveBtn.textContent = "💾 Save Config";
    });

    const restartBtn = document.getElementById("restart");
    restartBtn.addEventListener("click", async () => {
        if (!confirm("Restart backend server?")) return;
        restartBtn.disabled = true;
        restartBtn.textContent = "Restarting...";
        statusEl.className = "status success";
        try {
            await fetch("/api/settings/restart", { method: "POST" });
            let seconds = 5;
            const countdown = setInterval(() => {
                statusEl.textContent = `⏳ Reloading in ${seconds}s`;
                seconds--;
                if (seconds < 0) { clearInterval(countdown); window.location.reload(); }
            }, 1000);
        } catch (err) {
            statusEl.className = "status error";
            statusEl.textContent = "✗ " + err.message;
            restartBtn.disabled = false;
        }
    });

    // Initial Load
    loadSettings();
}
