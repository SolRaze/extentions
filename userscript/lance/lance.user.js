// ==UserScript==
// @name         lance
// @namespace    https://github.com/SolRaze/extentions/blob/main/userscript/lance
// @version      2.1
// @description  chat export, usage and context pies, enter-as-newline on claude, deepseek, venice and brave ask
// @author       SolRaze
// @homepageURL  https://github.com/SolRaze/extentions
// @supportURL   https://github.com/SolRaze/extentions/issues
// @license      MIT
// @icon         data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMjIgMjIiIGZpbGw9ImN1cnJlbnRDb2xvciIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNNSAxOUgzVjE3SDRWMTZINVYxNUg2VjE0SDVWMTNINlYxMkg3VjExSDlWMTBIMTBWOUgxMVY4SDEzVjdIMTRWNkgxNVY1SDE2VjRIMThWM0gxOVY0SDE4VjZIMTdWN0gxNlY4SDE1VjlIMTRWMTFIMTNWMTJIMTJWM TNIMTFWMTVIMTBWMTZIOVYxN0g4VjE2SDdWMTdINlYxOEg1WiIvPjwvc3ZnPg==
// @include      *://claude.ai/*
// @include      *://chat.deepseek.com/*
// @include      *://venice.ai/*
// @include      *://search.brave.com/ask*
// @noframes
// @run-at       document-idle
// @grant        GM_setValue
// @grant        GM_getValue
// @downloadURL https://update.greasyfork.org/scripts/592831/lance.user.js
// @updateURL https://update.greasyfork.org/scripts/592831/lance.meta.js
// ==/UserScript==

// Pure helpers (exported for selftest)
// yyyymmdd_turns_title, turns zero-padded to 4 so a folder sorts by date then length
const makeFilename = (title, turns, d = new Date()) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(turns).padStart(4, '0')}_${title}`;

// [{ role, text }] to [{ q, a }]: every reply goes under the user message before it, an unanswered prompt keeps an empty a.
const group = (msgs) => {
    const pairs = [];
    for (const m of msgs) {
        if (m.role === 'user') pairs.push({ q: m.text, a: '' });
        else {
            if (!pairs.length) pairs.push({ q: '', a: '' });
            const p = pairs[pairs.length - 1];
            p.a = [p.a, m.text].filter(Boolean).join('\n\n');
        }
    }
    return pairs;
};

// Edited and regenerated messages make a tree; this is the branch on screen, root first.
const branch = (list, id, parent, leaf) => {
    const all = new Map(list.map(m => [m[id], m])), out = [];
    for (let m = all.get(leaf) || list[list.length - 1]; m && all.delete(m[id]); m = all.get(m[parent])) out.unshift(m);
    return out;
};

const fence = (code, lang = '') => {
    const f = '`'.repeat(Math.max(3, ...(code.match(/`+/g) || []).map(t => t.length + 1)));
    return `\n\n${f}${lang}\n${code.replace(/\n$/, '')}\n${f}\n\n`;
};

// Dom to markdown. Blocks carry their own blank lines; joining keeps the larger gap, so text inside a fence is never touched.
const join = (parts) => parts.reduce((a, b) => {
    if (a.endsWith('\n') || !a) b = b.replace(/^ +/, '');
    if (b.startsWith('\n')) a = a.replace(/ +$/, '');
    const t = /\n*$/.exec(a)[0].length, h = /^\n*/.exec(b)[0].length;
    return a.slice(0, a.length - t) + '\n'.repeat(Math.max(t, h)) + b.slice(h);
}, '');
const rowsOf = (n) => [...n.childNodes].flatMap(c => c.tagName === 'TR' ? [c] : c.nodeType === 1 ? rowsOf(c) : []);
function md(n) {
    if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
    if (n.nodeType !== 1) return '';
    const tag = n.tagName.toUpperCase(), cls = n.getAttribute('class') || '';
    if (/^(BUTTON|SVG|STYLE|SCRIPT)$/.test(tag) || /\bcode-block-header\b/.test(cls)) return '';
    if (/\bkatex(-display)?\b/.test(cls)) {
        const tex = n.querySelector('annotation')?.textContent.trim();
        if (tex) return /\bkatex-display\b/.test(cls) ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`;
    }
    if (tag === 'PRE') {
        const lang = /language-([\w+#-]+)/.exec([cls, ...[...n.childNodes].map(c => c.getAttribute?.('class') || '')].join(' '))?.[1]
            || n.closest?.('.codeblock')?.querySelector('.code-block-header span')?.textContent.trim();
        const code = [...n.childNodes].find(c => c.tagName === 'CODE') || n;
        return fence(code.textContent, lang);
    }
    if (tag === 'CODE') return '`' + n.textContent + '`';
    if (tag === 'BR') return '\n';
    if (tag === 'HR') return '\n\n---\n\n';
    if (tag === 'IMG') return `![${n.getAttribute('alt') || ''}](${n.src || n.getAttribute('src') || ''})`;
    if (tag === 'TABLE') {
        const rows = rowsOf(n).map(r => [...r.childNodes].filter(c => /^T[HD]$/.test(c.tagName))
            .map(c => md(c).trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|')));
        if (!rows.length) return '';
        const line = (r) => `| ${r.join(' | ')} |`;
        return `\n\n${[line(rows[0]), line(rows[0].map(() => '---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
    }
    if (tag === 'UL' || tag === 'OL') {
        let i = parseInt(n.getAttribute('start') ?? 1, 10) || 0;
        const items = [...n.childNodes].filter(c => c.tagName === 'LI').map(li => {
            const mark = tag === 'OL' ? `${i++}. ` : '- ';
            return mark + md(li).trim().replace(/\n(?=[^\n])/g, '\n' + ' '.repeat(mark.length));
        });
        const gap = n.parentNode?.tagName === 'LI' ? '\n' : '\n\n';
        return gap + items.join('\n') + gap;
    }
    const t = join([...n.childNodes].map(md));
    if (!t.trim()) return tag === 'SPAN' ? t : '';
    if (tag === 'STRONG' || tag === 'B') return `**${t}**`;
    if (tag === 'EM' || tag === 'I') return `*${t}*`;
    if (tag === 'A') return n.href ? `[${t.trim()}](${n.href})` : t;
    if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(+tag[1])} ${t.trim()}\n\n`;
    if (tag === 'BLOCKQUOTE') return `\n\n${t.trim().replace(/^/gm, '> ')}\n\n`;
    if (/^(P|DIV|SECTION|ARTICLE|DETAILS|SUMMARY)$/.test(tag)) return `\n\n${t.trim()}\n\n`;
    return t;
}
const toMd = (n) => md(n).trim();

// Claude and deepseek serve the chat as raw markdown. Reasoning is left out; files written by a tool are kept as code.
const claudeText = (m) => [
    ...[...(m.attachments || []), ...(m.files || [])].map(f => f.file_name && `file: \`${f.file_name}\``),
    ...(m.content?.length ? m.content : [{ type: 'text', text: m.text }]).map(b => b.type === 'text' ? b.text
        : b.type === 'tool_use' && typeof (b.input?.content ?? b.input?.file_text) === 'string'
            ? `${b.input.title || b.input.path || b.name}${fence(b.input.content ?? b.input.file_text)}`.trim() : ''),
].filter(Boolean).join('\n\n');
const deepseekText = (m) => [
    ...(m.files || []).map(f => f.file_name && `file: \`${f.file_name}\``),
    ...(m.fragments?.length ? m.fragments.filter(f => /^(REQUEST|RESPONSE|TEMPLATE_RESPONSE)$/.test(f.type)).map(f => f.content) : [m.content]),
].filter(Boolean).join('\n\n');

if (typeof module !== 'undefined') module.exports = { makeFilename, group, branch, toMd, claudeText, deepseekText };
else (function () {
    'use strict';

    const qs = (sel, root = document) => root.querySelector(sel);
    const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

    const store = (() => { try { return JSON.parse(GM_getValue('lance_cfg') || '{}'); } catch (_) { return {}; } })();
    const CFG = { ...store, enterNewline: store.enterNewline ?? true, usageTracker: store.usageTracker ?? true };
    const saveCfg = () => GM_setValue('lance_cfg', JSON.stringify(CFG));

    const jget = async (url, headers) => {
        const r = await fetch(url, { credentials: 'include', headers });
        if (!r.ok) throw new Error(`${new URL(url, location.href).pathname.split('/').pop()} ${r.status}`);
        return r.json();
    };
    const chatId = () => /\/(?:chat|s)\/([0-9a-f-]{36})/.exec(location.pathname)?.[1];
    const about = (msgs) => Math.round(msgs.reduce((n, m) => n + m.text.length, 0) / 4);
    const until = (t) => {
        const m = Math.round((new Date(t) - Date.now()) / 60000);
        return m < 60 ? `${Math.max(m, 1)} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
    };

    // read(): the open chat as { title, msgs, tokens, window, exact }, null when none is open. window 0 = the site does not say.
    // usage(): [{ label, pct, text, note }], text is what the pie shows. Sites without it publish no limit.
    let org = null;
    const claudeOrg = async () => org ??= (await jget('/api/organizations')).find(o => o.capabilities?.includes('chat'))?.uuid;
    // Chat windows from support.claude.com article 8606394; claude.ai does not send them with the chat.
    const claudeWindow = (model = '') => /(opus|sonnet|fable)-5/.test(model) ? 1e6 : /opus-4-[678]/.test(model) ? 5e5 : 2e5;
    let veniceModels = null;

    const SITES = {
        'claude.ai': {
            name: 'claude', input: 'div.ProseMirror',
            async read() {
                const id = chatId();
                if (!id) return null;
                const c = await jget(`/api/organizations/${await claudeOrg()}/chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true`);
                const msgs = branch(c.chat_messages, 'uuid', 'parent_message_uuid', c.current_leaf_message_uuid)
                    .map(m => ({ role: m.sender === 'human' ? 'user' : 'assistant', text: claudeText(m) }));
                return { title: c.name, msgs, tokens: about(msgs), window: claudeWindow(c.model) };
            },
            async usage() {
                const u = await jget(`/api/organizations/${await claudeOrg()}/usage`);
                return (u.limits || []).map(l => ({ label: l.kind.replace('_all', '').replace(/_/g, ' '), pct: l.percent, text: `${Math.round(l.percent)}%`, note: l.resets_at ? `resets in ${until(l.resets_at)}` : '' }));
            },
        },
        'chat.deepseek.com': {
            name: 'deepseek', input: 'textarea',
            async read() {
                const id = chatId();
                if (!id) return null;
                const token = JSON.parse(localStorage.getItem('userToken') || '{}').value;
                const d = (await jget(`/api/v0/chat/history_messages?chat_session_id=${id}`, { Authorization: `Bearer ${token}` })).data?.biz_data;
                if (!d?.chat_messages) throw new Error('deepseek sent no messages');
                const path = branch(d.chat_messages, 'message_id', 'parent_id', d.chat_session.current_message_id);
                const msgs = path.map(m => ({ role: m.role === 'USER' ? 'user' : 'assistant', text: deepseekText(m) }));
                const used = Math.max(0, ...path.map(m => m.accumulated_token_usage || 0));
                return { title: d.chat_session.title, msgs, tokens: used || about(msgs), exact: !!used, window: 1e6 };
            },
        },
        'venice.ai': {
            name: 'venice', input: 'textarea',
            async read() {
                const msgs = qsa('.prose.whitespace-normal').map(e => ({ role: e.closest('.assistant') ? 'assistant' : 'user', text: toMd(e) }));
                if (!msgs.length) return null;
                veniceModels ??= (await jget('https://outerface.venice.ai/api/app/models?matureFilter=true&onlySafeVenice=true')).text.models;
                const shown = new Set(qsa('button').map(b => b.innerText.trim()));
                const model = veniceModels.find(m => shown.has(m.friendly_name)) || veniceModels.find(m => m.default);
                return { msgs, tokens: about(msgs), window: model?.maxContextLength || 0 };
            },
            // Only the messages left are sent, so the full amount is the most ever seen left.
            async usage() {
                const c = (await jget('https://outerface.venice.ai/api/inference/rate-limits')).chat;
                if (c?.remaining == null) return [];
                const max = Math.max(CFG.veniceMax || 1, c.remaining);
                if (max !== CFG.veniceMax) { CFG.veniceMax = max; saveCfg(); }
                return [{ label: 'messages left', pct: Math.round(100 - c.remaining / max * 100), text: String(c.remaining), note: `resets in ${until(c.resetAt)}` }];
            },
        },
        'search.brave.com': {
            name: 'brave', input: 'textarea',
            async read() {
                const msgs = qsa('.message.user .user-bubble-text, .message.assistant')
                    .map(e => e.matches('.assistant') ? { role: 'assistant', text: toMd(e) } : { role: 'user', text: e.innerText.trim() });
                return msgs.length ? { msgs, tokens: about(msgs), window: 0 } : null;
            },
        },
    };
    const SITE = SITES[location.hostname.replace(/^www\./, '')];
    if (!SITE) return;

    // Enter makes a line, cmd or ctrl + enter hands the site its own plain enter. Synthetic keys pass through untouched.
    window.addEventListener('keydown', e => {
        if (!CFG.enterNewline || !e.isTrusted || e.key !== 'Enter' || e.altKey || e.shiftKey || e.isComposing || e.keyCode === 229) return;
        const t = e.composedPath()[0];
        if (!t.closest?.(SITE.input)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const press = (shiftKey) => {
            const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, shiftKey, bubbles: true, cancelable: true, composed: true });
            t.dispatchEvent(ev);
            return ev.defaultPrevented;
        };
        if (e.metaKey || e.ctrlKey) press(false);
        else if (t.tagName === 'TEXTAREA') document.execCommand('insertText', false, '\n');
        else if (!press(true)) document.execCommand('insertParagraph');
    }, true);

    // ---- export ----
    function save(text, mime, filename) {
        const u = URL.createObjectURL(new Blob([text], { type: mime }));
        const a = Object.assign(document.createElement('a'), { href: u, download: filename });
        document.body.appendChild(a); a.click();
        setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 1000);
    }
    async function fileExport(fmt) {
        const chat = await SITE.read();
        if (!chat?.msgs.length) throw new Error('no chat open');
        const pairs = group(chat.msgs);
        const title = (chat.title || pairs[0].q || SITE.name).trim().replace(/[\/\\?%*:|"<>.\s]+/g, '_').slice(0, 60);
        const name = `${makeFilename(title, pairs.length)}.${fmt}`;
        if (fmt === 'json') return save(JSON.stringify(pairs, null, 2), 'application/json', name);
        const top = ['---', `title: ${JSON.stringify(title)}`, `date: "${new Date().toISOString()}"`, `source: ${SITE.name}`, `url: ${JSON.stringify(location.href)}`, `turns: ${pairs.length}`, '---', '', ''].join('\n');
        save(top + pairs.map(p => `## user\n\n${p.q.trim()}\n\n## assistant\n\n${p.a.trim()}\n\n---\n\n`).join(''), 'text/markdown', name);
    }

    // Side pill: a tab on the right edge that opens this script's panel, in a closed shadow root so site css cannot reach it.
    // Identical copies in mark, flush, hoard, pace and lance: change all five together.
    // Slots, 64px apart around the middle: flush -1 | mark 0, on every site | hoard, pace, lance 1, never on one site together.
    // mark shares youtube with flush and instagram with hoard; pace and lance run where no other pill does.
    // Mounted on <html>, outside any fullscreen element, so fullscreen hides it.
    const SIDE_PILL_CSS = `
    :host { all: initial; }
    button { position: fixed; right: 0; top: calc(50% - 28px + var(--slot) * 64px); z-index: 2147482999; box-sizing: border-box;
        width: 24px; height: 56px; margin: 0; padding: 0; display: grid; place-items: center; writing-mode: vertical-rl;
        background: #1a1a1d; color: #d4d4d8; border: 1px solid #ffffff24; border-right: 0; border-radius: 8px 0 0 8px;
        font: 500 11px/1 system-ui, sans-serif; letter-spacing: .04em; cursor: pointer;
        opacity: .7; transform: translateX(6px); transition: transform .15s cubic-bezier(.23, 1, .32, 1), opacity .15s; }
    button:hover, button:focus-visible, button[aria-expanded="true"] { opacity: 1; transform: none; }
    button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    button[aria-expanded="true"] { color: #fff; box-shadow: inset 2px 0 #fff; }
    button:active { transform: scale(.97); }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } }
    `;
    function sidePill(id, label, slot, title, onclick) {
        const host = document.createElement('div');
        host.id = id;
        const root = host.attachShadow({ mode: 'closed' });
        const style = document.createElement('style');
        style.textContent = SIDE_PILL_CSS;
        const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, onclick });
        btn.setAttribute('aria-label', title);
        btn.setAttribute('aria-expanded', 'false');
        btn.style.setProperty('--slot', slot);
        root.append(style, btn);
        document.documentElement.append(host);
        return { host, root, btn, open: (on) => { btn.setAttribute('aria-expanded', String(!!on)); host.toggleAttribute('data-open', !!on); } };
    }

    // The pill opens a small menu beside it, kept in the pill's shadow root. The pies float under the pill.
    const MENU_CSS = `
    .menu { position: fixed; right: 44px; top: calc(50% - 28px); z-index: 2147483646; display: flex; flex-direction: column; gap: 1px;
        min-width: 200px; padding: 4px; background: #0b0b0c; border: 1px solid #333; border-radius: 8px; box-shadow: 0 12px 40px #0009; }
    .menu[hidden], .pies[hidden], .pie[hidden] { display: none; }
    .menu button { all: unset; position: static; padding: 9px 12px; border-radius: 6px; cursor: pointer; color: #ddd; font: 13px/1.4 system-ui, sans-serif; white-space: nowrap; }
    .menu button:hover, .menu button:focus-visible { background: #26262a; color: #fff; }
    .menu button:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
    .note { padding: 8px 12px; color: #a1a1aa; font: 12px/1.6 system-ui, sans-serif; white-space: pre-line; }
    .note:empty { display: none; }
    .pies { position: fixed; right: 4px; top: calc(50% + 100px); z-index: 2147482999; display: grid; gap: 6px; cursor: pointer; }
    .pie { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; box-shadow: 0 0 0 1px #ffffff24, 0 2px 8px #0006;
        background: radial-gradient(#1a1a1d 0 56%, #0000 58%), conic-gradient(var(--c) calc(var(--p) * 1%), #4a4a52 0) #1a1a1d;
        color: #f4f4f5; font: 600 10px/1 system-ui, sans-serif; }
    `;
    const short = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
    const el = (cls) => Object.assign(document.createElement('div'), { className: cls });

    const menu = el('menu'), note = el('note'), pies = el('pies'), usagePie = el('pie'), contextPie = el('pie');
    menu.hidden = true;
    const pill = sidePill('lance-pill', 'lance', 1, 'lance menu', () => show(menu.hidden));
    const show = (on) => { menu.hidden = !on; pill.open(on); if (on) { refresh(true); qs('button', menu).focus(); } };
    const item = (label, fn) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
        b.onclick = () => fn(b);
        menu.append(b);
    };
    const exportItem = (fmt, label) => item(label, () => fileExport(fmt).then(() => show(false), e => { note.textContent = `export failed: ${e.message}`; }));
    const toggleItem = (key, label) => {
        const text = () => `${label}: ${CFG[key] ? 'on' : 'off'}`;
        item(text(), b => { CFG[key] = !CFG[key]; saveCfg(); b.textContent = text(); refresh(true); });
    };
    menu.append(note);
    exportItem('md', 'export markdown');
    exportItem('json', 'export json');
    toggleItem('enterNewline', 'enter makes a new line');
    toggleItem('usageTracker', 'usage and context pies');
    pies.append(usagePie, contextPie);
    pies.onclick = () => show(menu.hidden);
    const style = document.createElement('style');
    style.textContent = MENU_CSS;
    pill.root.append(style, menu, pies);
    document.addEventListener('mousedown', e => { if (!menu.hidden && !e.composedPath().includes(pill.host)) show(false); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { show(false); pill.btn.focus(); } }, true);

    function draw(pie, pct, text, title) {
        pie.hidden = false;
        pie.style.setProperty('--p', Math.min(100, Math.max(0, pct)));
        pie.style.setProperty('--c', pct >= 90 ? '#f87171' : pct >= 70 ? '#fbbf24' : '#ddd');
        pie.textContent = text;
        pie.title = title;
        pie.setAttribute('role', 'img');
        pie.setAttribute('aria-label', title);
    }

    // The fullest limit is the one that stops the chat, so it is the one on the pie. The chat is read again only once its page changed.
    const S = { href: '', at: 0, seen: '', usage: '', context: '' };
    async function refresh(force) {
        pies.hidden = !CFG.usageTracker;
        if (!CFG.usageTracker) { S.usage = S.context = note.textContent = ''; return; }
        const href = location.href;
        if (href !== S.href) { contextPie.hidden = true; S.context = ''; S.seen = ''; }
        S.href = href; S.at = Date.now();
        const usage = async () => {
            const rows = SITE.usage ? await SITE.usage() : [];
            usagePie.hidden = !rows.length;
            S.usage = rows.map(r => `${r.label} ${r.text}${r.note ? ` | ${r.note}` : ''}`).join('\n');
            if (rows.length) { const top = rows.reduce((a, b) => b.pct > a.pct ? b : a); draw(usagePie, top.pct, top.text, `usage\n${S.usage}`); }
        };
        const context = async () => {
            const seen = `${href} ${document.body.textContent.length}`;
            if (!force && seen === S.seen) return;
            const c = await SITE.read();
            if (href !== location.href) return;
            S.seen = seen;
            contextPie.hidden = !c;
            S.context = c ? `context ${c.exact ? '' : 'about '}${short(c.tokens)}${c.window ? ` of ${short(c.window)}` : ' tokens'}` : '';
            if (c) { const pct = c.window ? c.tokens / c.window * 100 : 0; draw(contextPie, pct, c.window ? `${Math.round(pct)}%` : short(c.tokens), S.context); }
        };
        await Promise.all([
            usage().catch(e => { usagePie.hidden = true; S.usage = `usage failed: ${e.message}`; }),
            context().catch(e => { contextPie.hidden = true; S.context = `context failed: ${e.message}`; }),
        ]);
        note.textContent = [S.usage, S.context].filter(Boolean).join('\n');
    }
    usagePie.hidden = contextPie.hidden = true;
    refresh();
    setInterval(() => { if (!document.hidden && (location.href !== S.href || Date.now() - S.at > 60000)) refresh(); }, 3000);
})();
