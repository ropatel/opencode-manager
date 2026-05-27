require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const http = require('http');
const configManager = require('./configManager');

const app = express();
const PORT = process.env.PORT || 3377;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../public')));

function ollamaBase() {
    return {
        host: process.env.OLLAMA_HOST || '127.0.0.1',
        port: parseInt(process.env.OLLAMA_PORT || '11434', 10)
    };
}

function ollamaRequest(method, urlPath, body) {
    return new Promise((resolve, reject) => {
        const { host, port } = ollamaBase();
        const payload = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: host, port, method, path: urlPath,
            headers: {
                'Content-Type': 'application/json',
                ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
            }
        }, res => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString();
                try { resolve({ status: res.statusCode, data: JSON.parse(text) }); }
                catch { resolve({ status: res.statusCode, data: text }); }
            });
        });
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });
}

// ── Generic HTTP GET (for provider status checks) ────────────────────────────
function httpGet(urlStr, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
        let url;
        try { url = new URL(urlStr); } catch (e) { return reject(e); }
        const proto = url.protocol === 'https:' ? require('https') : http;
        let req;
        const timer = setTimeout(() => { req && req.destroy(); reject(new Error('timeout')); }, timeoutMs);
        req = proto.get({
            hostname: url.hostname,
            port: url.port || (url.protocol === 'https:' ? 443 : 80),
            path: url.pathname + url.search,
            headers: { 'Accept': 'application/json' }
        }, res => {
            clearTimeout(timer);
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString();
                try { resolve({ status: res.statusCode, data: JSON.parse(text) }); }
                catch { resolve({ status: res.statusCode, data: text }); }
            });
        });
        req.on('error', e => { clearTimeout(timer); reject(e); });
    });
}

// ── Config ───────────────────────────────────────────────────────────────────
app.get('/api/config', async (req, res) => {
    res.json(await configManager.readConfig());
});

app.post('/api/config', async (req, res) => {
    const ok = await configManager.writeConfig(req.body);
    ok ? res.json({ ok: true }) : res.status(500).json({ error: 'Write failed' });
});

// ── All providers status ──────────────────────────────────────────────────────
app.get('/api/providers/status', async (req, res) => {
    const cfg = await configManager.readConfig();
    const providers = cfg.provider || {};

    const results = await Promise.all(
        Object.entries(providers).map(async ([id, provider]) => {
            const baseURL = (provider.options?.baseURL || '').replace(/\/$/, '');
            const isLocal = /127\.0\.0\.1|localhost/.test(baseURL);

            let online = false;
            let liveModels = [];

            try {
                const { status, data } = await httpGet(baseURL + '/models');
                if (status === 200) {
                    online = true;
                    const list = data.data || data.models || [];
                    liveModels = list.map(m => m.id || m.name).filter(Boolean);
                }
            } catch {}

            return {
                id,
                name: provider.name || id,
                baseURL,
                isLocal,
                online,
                configuredModels: provider.models || {},
                liveModels,
            };
        })
    );

    res.json(results);
});

// ── Ollama status ─────────────────────────────────────────────────────────────
app.get('/api/ollama/status', async (req, res) => {
    const base = ollamaBase();
    try {
        await ollamaRequest('GET', '/api/tags');
        res.json({ online: true, host: base.host, port: base.port });
    } catch {
        res.json({ online: false, host: base.host, port: base.port });
    }
});

// ── List models ───────────────────────────────────────────────────────────────
app.get('/api/ollama/models', async (req, res) => {
    try {
        const { data } = await ollamaRequest('GET', '/api/tags');
        res.json(data.models || []);
    } catch {
        res.status(503).json([]);
    }
});

// ── Delete model ──────────────────────────────────────────────────────────────
app.delete('/api/ollama/models', async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });
    try {
        await ollamaRequest('DELETE', '/api/delete', { name });
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ── Pull model (SSE stream) ───────────────────────────────────────────────────
app.post('/api/ollama/pull', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const { host, port } = ollamaBase();
    const payload = JSON.stringify({ name, stream: true });
    const ollamaReq = http.request({
        hostname: host, port, path: '/api/pull', method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        }
    }, ollamaRes => {
        ollamaRes.on('data', chunk => {
            chunk.toString().split('\n').filter(Boolean).forEach(line => {
                res.write(`data: ${line}\n\n`);
            });
        });
        ollamaRes.on('end', () => res.end());
    });
    ollamaReq.on('error', e => {
        res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
        res.end();
    });
    ollamaReq.write(payload);
    ollamaReq.end();
});

// ── Create custom model ───────────────────────────────────────────────────────
app.post('/api/ollama/create', async (req, res) => {
    const { name, modelfile } = req.body;
    if (!name || !modelfile) return res.status(400).json({ error: 'name and modelfile required' });
    try {
        const { data } = await ollamaRequest('POST', '/api/create', { name, modelfile, stream: false });
        res.json({ ok: true, data });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.listen(PORT, () => {
    console.log(`\n  OpenCode Manager  →  http://localhost:${PORT}\n`);
});
