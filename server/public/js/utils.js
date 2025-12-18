export function showStatus(elementId, msg, type) {
    const statusEl = document.getElementById(elementId);
    if (!statusEl) return;

    statusEl.className = `status ${type}`;
    statusEl.textContent = msg;
    statusEl.style.display = 'block';

    // Auto-hide after 3 seconds for success/info messages, keep errors longer
    if (type !== 'error') {
        setTimeout(() => { statusEl.style.display = 'none'; }, 3000);
    }
}
