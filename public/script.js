// ─── State ─────────────────────────────────────────────────────────────────────
let config = {};
let ollamaOnline = false;
let pendingPerms = {};

// ─── Boot ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    setupNav();
    await Promise.all([loadConfig(), checkOllama()]);
    showView('overview');
    renderRecommendedGrid();
});

// ─── Navigation ────────────────────────────────────────────────────────────────
function setupNav() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            showView(link.dataset.view);
        });
    });
}

function showView(id) {
    document.querySelectorAll('.nav-link').forEach(l =>
        l.classList.toggle('active', l.dataset.view === id));
    document.querySelectorAll('.view').forEach(v =>
        v.classList.toggle('hidden', v.id !== 'view-' + id));

    const renders = {
        overview:    renderOverview,
        settings:    renderSettings,
        providers:   renderProviders,
        permissions: renderPermissions,
        instructions: renderInstructions,
        rawjson:     renderRawJson,
        models:      renderModels,
    };
    renders[id]?.();
}

// ─── Config helpers ─────────────────────────────────────────────────────────────
async function loadConfig() {
    try {
        const r = await fetch('/api/config');
        config = await r.json();
    } catch { config = {}; }
}

async function saveConfigData(data) {
    try {
        const r = await fetch('/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error('Save failed');
        config = data;
        toast('Saved successfully', 'success');
        return true;
    } catch (e) {
        toast('Error: ' + e.message, 'error');
        return false;
    }
}

function cloneConfig() { return JSON.parse(JSON.stringify(config)); }

// ─── Ollama ─────────────────────────────────────────────────────────────────────
async function checkOllama() {
    try {
        const r = await fetch('/api/ollama/status');
        const d = await r.json();
        ollamaOnline = d.online;
    } catch { ollamaOnline = false; }
}

// ─── Toast ──────────────────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
    setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 300);
    }, 3200);
}

// ─── Overview ───────────────────────────────────────────────────────────────────
function renderOverview() {
    const baseURL = config?.provider?.ollama?.baseURL || 'http://localhost:11434/v1';
    const activeModel = config?.model || '—';
    const permCount = Object.keys(config?.permissions || {}).length;
    const instrCount = (config?.instructions || []).length;

    document.getElementById('overview-stats').innerHTML = `
        <div class="stat-card">
            <div class="stat-label">Ollama</div>
            <div class="stat-value ${ollamaOnline ? 'text-green' : 'text-red'}">
                <span class="dot ${ollamaOnline ? 'dot-green' : 'dot-red'}"></span>
                ${ollamaOnline ? 'Online' : 'Offline'}
            </div>
            <div class="stat-sub">${baseURL}</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Active Model</div>
            <div class="stat-value sm">${activeModel}</div>
            <div class="stat-sub">Current selection</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Permissions</div>
            <div class="stat-value">${permCount}</div>
            <div class="stat-sub">Tools configured</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Instructions</div>
            <div class="stat-value">${instrCount}</div>
            <div class="stat-sub">Instruction files</div>
        </div>
    `;

    document.getElementById('overview-info').innerHTML = `
        <div class="card">
            <div class="card-title">Configuration File</div>
            <p class="text-muted" style="font-size:13px;">
                Reads and writes <code>~/.config/opencode/opencode.json</code> directly.
                Changes take effect the next time you start an OpenCode session.
                All saves overwrite the file immediately — use <strong style="color:var(--text);">Raw JSON</strong> to manually revert.
            </p>
        </div>
    `;
}

// ─── Settings ───────────────────────────────────────────────────────────────────
async function renderSettings() {
    let models = [];
    if (ollamaOnline) {
        try {
            const r = await fetch('/api/ollama/models');
            models = (await r.json()).map(m => m.name);
        } catch {}
    }
    if (config.model && !models.includes(config.model)) models.unshift(config.model);
    if (!models.length) models = ['llama3.2', 'llama3.1', 'mistral', 'phi3'];

    const sel = document.getElementById('setting-model');
    sel.innerHTML = models.map(m =>
        `<option value="${m}" ${m === config.model ? 'selected' : ''}>${m}</option>`
    ).join('');

    document.getElementById('setting-autoupdate').checked = !!config.autoupdate;
    document.getElementById('setting-snapshot').checked   = !!config.snapshot;
    document.getElementById('setting-share').checked      = !!config.share;
}

async function saveSettings() {
    const next = cloneConfig();
    next.model      = document.getElementById('setting-model').value;
    next.autoupdate = document.getElementById('setting-autoupdate').checked;
    next.snapshot   = document.getElementById('setting-snapshot').checked;
    next.share      = document.getElementById('setting-share').checked;
    await saveConfigData(next);
}

// ─── Providers ──────────────────────────────────────────────────────────────────
function renderProviders() {
    const url = config?.provider?.ollama?.baseURL || 'http://localhost:11434/v1';
    document.getElementById('provider-url').value = url;
    document.getElementById('provider-ip').value = '';
}

function useThisIP() {
    const ip = document.getElementById('provider-ip').value.trim();
    if (!ip) return toast('Enter an IP address first', 'error');
    document.getElementById('provider-url').value = `http://${ip}:11434/v1`;
    document.getElementById('provider-ip').value = '';
    toast('URL updated — click Save Provider to apply', 'info');
}

async function saveProvider() {
    const url = document.getElementById('provider-url').value.trim();
    if (!url) return toast('Enter a valid URL', 'error');
    const next = cloneConfig();
    if (!next.provider) next.provider = {};
    next.provider.ollama = { name: 'Ollama', baseURL: url };
    await saveConfigData(next);
}

// ─── Permissions ────────────────────────────────────────────────────────────────
const TOOLS = [
    { id: 'bash',  label: 'bash',  desc: 'Execute shell commands' },
    { id: 'edit',  label: 'edit',  desc: 'Edit existing files' },
    { id: 'write', label: 'write', desc: 'Create and write new files' },
    { id: 'read',  label: 'read',  desc: 'Read file contents' },
];

function renderPermissions() {
    pendingPerms = Object.assign(
        { bash: 'ask', edit: 'ask', write: 'ask', read: 'allow' },
        config.permissions || {}
    );

    document.getElementById('permissions-list').innerHTML = TOOLS.map(tool => {
        const cur = pendingPerms[tool.id] || 'ask';
        return `
        <div class="permission-row">
            <div class="permission-tool">
                <code>${tool.label}</code>
                <span class="permission-desc">${tool.desc}</span>
            </div>
            <div class="perm-group" id="perm-group-${tool.id}">
                ${['allow','ask','deny'].map(p => `
                    <button class="perm-btn ${cur === p ? 'active-' + p : ''}"
                        data-tool="${tool.id}" data-value="${p}"
                        onclick="togglePerm(this)">
                        ${p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>`).join('')}
            </div>
        </div>`;
    }).join('');
}

function togglePerm(btn) {
    const tool = btn.dataset.tool;
    const val  = btn.dataset.value;
    pendingPerms[tool] = val;
    const group = document.getElementById('perm-group-' + tool);
    group.querySelectorAll('.perm-btn').forEach(b => {
        b.className = 'perm-btn' + (b.dataset.value === val ? ' active-' + val : '');
    });
}

async function savePermissions() {
    const next = cloneConfig();
    next.permissions = { ...pendingPerms };
    await saveConfigData(next);
}

// ─── Instructions ────────────────────────────────────────────────────────────────
function renderInstructions() {
    const paths = config.instructions || [];
    const list  = document.getElementById('instructions-list');
    if (!paths.length) {
        list.innerHTML = '<p class="instruction-empty">No instruction files configured yet.</p>';
        return;
    }
    list.innerHTML = paths.map((p, i) => `
        <div class="instruction-item">
            <span class="instruction-path" title="${p}">${p}</span>
            <button class="btn btn-ghost btn-sm" onclick="removeInstruction(${i})" title="Remove">✕</button>
        </div>`
    ).join('');
}

async function addInstruction() {
    const input = document.getElementById('instruction-input');
    const path  = input.value.trim();
    if (!path) return toast('Enter a file path', 'error');
    const next = cloneConfig();
    next.instructions = [...(next.instructions || []), path];
    if (await saveConfigData(next)) {
        input.value = '';
        renderInstructions();
    }
}

async function removeInstruction(index) {
    const next = cloneConfig();
    next.instructions = (next.instructions || []).filter((_, i) => i !== index);
    if (await saveConfigData(next)) renderInstructions();
}

// ─── Raw JSON ────────────────────────────────────────────────────────────────────
function renderRawJson() {
    document.getElementById('raw-json-editor').value = JSON.stringify(config, null, 2);
}

function revertRawJson() {
    renderRawJson();
    toast('Reverted to current saved config', 'info');
}

async function saveRawJson() {
    const text = document.getElementById('raw-json-editor').value;
    let parsed;
    try { parsed = JSON.parse(text); }
    catch (e) { return toast('Invalid JSON: ' + e.message, 'error'); }
    await saveConfigData(parsed);
}

// ─── Models ──────────────────────────────────────────────────────────────────────
async function renderModels() {
    const container = document.getElementById('models-container');

    if (!ollamaOnline) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-title">Ollama is offline</div>
                <div class="empty-state-desc">Start Ollama to view and manage installed models</div>
            </div>`;
        return;
    }

    container.innerHTML = '<div class="loading"><span class="spin"></span> Loading models...</div>';

    try {
        const r = await fetch('/api/ollama/models');
        const models = await r.json();

        if (!models.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-title">No models installed</div>
                    <div class="empty-state-desc">Go to <strong>Pull Model</strong> to download one</div>
                </div>`;
            return;
        }

        container.innerHTML = `<div class="models-grid">${models.map(m => {
            const active = m.name === config.model;
            const size   = m.size ? (m.size / 1e9).toFixed(1) + ' GB' : '';
            const date   = m.modified_at ? new Date(m.modified_at).toLocaleDateString() : '';
            return `
            <div class="model-card ${active ? 'active-model' : ''}">
                <div class="model-name">
                    ${escHtml(m.name)}
                    ${active ? '<span class="model-badge">Active</span>' : ''}
                </div>
                <div class="model-meta">
                    ${size ? `<span>${size}</span>` : ''}
                    ${date ? `<span>${date}</span>` : ''}
                </div>
                <div class="model-actions">
                    ${!active ? `<button class="btn btn-secondary btn-sm" onclick="setActiveModel('${escAttr(m.name)}')">Set Active</button>` : ''}
                    <button class="btn btn-danger btn-sm" onclick="deleteModel('${escAttr(m.name)}')">Delete</button>
                </div>
            </div>`;
        }).join('')}</div>`;
    } catch (e) {
        container.innerHTML = `<p class="text-red" style="padding:20px 0;">Failed to load: ${e.message}</p>`;
    }
}

async function setActiveModel(name) {
    const next = cloneConfig();
    next.model = name;
    if (await saveConfigData(next)) renderModels();
}

async function deleteModel(name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
        const r = await fetch('/api/ollama/models', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });
        if (!r.ok) throw new Error('Delete failed');
        toast(`Deleted ${name}`, 'success');
        renderModels();
    } catch (e) {
        toast('Error: ' + e.message, 'error');
    }
}

// ─── Pull Model ───────────────────────────────────────────────────────────────────
const RECOMMENDED = [
    { name: 'llama3.2',          tag: '3B · Meta' },
    { name: 'llama3.1',          tag: '8B · Meta' },
    { name: 'mistral',           tag: '7B · Mistral AI' },
    { name: 'phi3.5',            tag: '3.8B · Microsoft' },
    { name: 'gemma2',            tag: '9B · Google' },
    { name: 'qwen2.5',           tag: '7B · Alibaba' },
    { name: 'deepseek-coder-v2', tag: 'Code · DeepSeek' },
    { name: 'codellama',         tag: '7B · Code · Meta' },
    { name: 'nomic-embed-text',  tag: 'Embeddings' },
];

function renderRecommendedGrid() {
    const el = document.getElementById('recommended-grid');
    if (!el) return;
    el.innerHTML = RECOMMENDED.map(m => `
        <div class="rec-chip" onclick="selectRecommended('${m.name}')">
            <strong>${m.name}</strong>
            <small>${m.tag}</small>
        </div>`
    ).join('');
}

function selectRecommended(name) {
    document.getElementById('pull-model-name').value = name;
    document.getElementById('pull-model-name').focus();
}

async function pullModel() {
    const name = document.getElementById('pull-model-name').value.trim();
    if (!name) return toast('Enter a model name', 'error');
    if (!ollamaOnline) return toast('Ollama is offline', 'error');

    const btn      = document.getElementById('pull-btn');
    const progress = document.getElementById('pull-progress');
    const bar      = document.getElementById('pull-bar');
    const status   = document.getElementById('pull-status');

    btn.disabled = true;
    btn.textContent = 'Pulling…';
    progress.style.display = 'block';
    bar.style.width = '0%';
    status.textContent = 'Connecting to Ollama…';

    try {
        const r = await fetch('/api/ollama/pull', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });

        const reader  = r.body.getReader();
        const decoder = new TextDecoder();
        let buffer    = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                try {
                    const d = JSON.parse(line.slice(6));
                    if (d.error) { toast('Pull error: ' + d.error, 'error'); break; }
                    if (d.total && d.completed) {
                        const pct = Math.min(99, Math.round((d.completed / d.total) * 100));
                        bar.style.width = pct + '%';
                        status.textContent = `${d.status || 'Downloading'} — ${pct}%`;
                    } else if (d.status) {
                        status.textContent = d.status;
                        if (/success/i.test(d.status)) bar.style.width = '100%';
                    }
                    if (d.done) {
                        bar.style.width = '100%';
                        status.textContent = 'Complete!';
                        toast(`"${name}" pulled successfully`, 'success');
                    }
                } catch {}
            }
        }
    } catch (e) {
        toast('Error: ' + e.message, 'error');
        status.textContent = 'Error: ' + e.message;
    } finally {
        btn.disabled = false;
        btn.textContent = 'Pull';
    }
}

// ─── Custom Model ─────────────────────────────────────────────────────────────────
async function createCustomModel() {
    const name      = document.getElementById('custom-model-name').value.trim();
    const modelfile = document.getElementById('custom-modelfile').value.trim();
    if (!name)      return toast('Enter a model name', 'error');
    if (!modelfile) return toast('Enter a Modelfile', 'error');
    if (!ollamaOnline) return toast('Ollama is offline', 'error');

    const statusEl = document.getElementById('custom-model-status');
    statusEl.textContent = 'Creating…';

    try {
        const r = await fetch('/api/ollama/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, modelfile })
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Create failed');
        toast(`Model "${name}" created!`, 'success');
        statusEl.textContent = '';
    } catch (e) {
        toast('Error: ' + e.message, 'error');
        statusEl.textContent = '';
    }
}

// ─── Utilities ────────────────────────────────────────────────────────────────────
function escHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(s) {
    return String(s).replace(/'/g, "\\'");
}
