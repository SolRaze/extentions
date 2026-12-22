// Self-check for lance.user.js pure helpers. Run: node selftest.js
const assert = require('assert');
const { makeFilename, group, branch, toMd, claudeText, deepseekText } = require('./lance.user.js');

assert.strictEqual(makeFilename('chat', 12, new Date(2026, 9, 5)), '20261005_0012_chat');
console.log('filename: ok');

const u = text => ({ role: 'user', text }), r = text => ({ role: 'assistant', text });
assert.deepStrictEqual(group([u('1'), r('a'), r('b'), u('2'), u('3')]), [{ q: '1', a: 'a\n\nb' }, { q: '2', a: '' }, { q: '3', a: '' }]);
assert.deepStrictEqual(group([r('a')]), [{ q: '', a: 'a' }]);
console.log('pairs: ok');

const tree = [{ id: 1, p: null }, { id: 2, p: 1 }, { id: 3, p: 1 }, { id: 4, p: 3 }];
assert.deepStrictEqual(branch(tree, 'id', 'p', 4).map(m => m.id), [1, 3, 4]);
assert.deepStrictEqual(branch(tree, 'id', 'p', 2).map(m => m.id), [1, 2]);
assert.deepStrictEqual(branch([{ id: 1, p: 2 }, { id: 2, p: 1 }], 'id', 'p', 1).map(m => m.id), [2, 1], 'a loop ends');
assert.deepStrictEqual(branch([], 'id', 'p', 1), []);
console.log('branch: ok');

// The few dom members toMd reads
const h = (tag, attrs, ...kids) => {
    const n = { nodeType: 1, tagName: tag.toUpperCase(), ...attrs, getAttribute: k => attrs?.[k] ?? null, querySelector: () => null };
    n.childNodes = kids.map(k => typeof k === 'string' ? { nodeType: 3, textContent: k } : k);
    n.childNodes.forEach(k => { k.parentNode = n; });
    n.textContent = n.childNodes.map(k => k.textContent).join('');
    return n;
};
assert.strictEqual(toMd(h('div', {}, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'a'), h('th', {}, 'b'))), h('tbody', {}, h('tr', {}, h('td', {}, '1|2'), h('td', {}, h('strong', {}, '3'))))))),
    '| a | b |\n| --- | --- |\n| 1\\|2 | **3** |');
assert.strictEqual(toMd(h('div', {}, h('p', {}, 'x'), ' ', h('ol', { start: '3' }, h('li', {}, 'one', h('ul', {}, h('li', {}, 'in ', h('code', {}, 'c')))), h('li', {}, h('p', {}, 'two'), h('pre', {}, h('code', { class: 'language-js' }, 'a\n\n\n  b\n')))))),
    'x\n\n3. one\n   - in `c`\n4. two\n\n   ```js\n   a\n\n\n     b\n   ```');
assert.strictEqual(toMd(h('pre', {}, h('code', {}, '```'))), '````\n```\n````');
assert.strictEqual(toMd(h('p', {}, 'a ', h('em', {}, 'b'), ' c', h('br', {}), 'd')), 'a *b* c\nd');
console.log('markdown: ok');

assert.strictEqual(claudeText({ files: [{ file_name: 'f.txt' }], content: [{ type: 'thinking', thinking: 'no' }, { type: 'text', text: 'hi' }, { type: 'tool_use', name: 't', input: { title: 'x', content: 'y' } }] }),
    'file: `f.txt`\n\nhi\n\nx\n\n```\ny\n```');
assert.strictEqual(deepseekText({ fragments: [{ type: 'THINK', content: 'no' }, { type: 'RESPONSE', content: 'yes' }] }), 'yes');
assert.strictEqual(deepseekText({ content: 'old' }), 'old');
console.log('messages: ok');
