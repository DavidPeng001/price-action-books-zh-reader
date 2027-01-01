const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { normalize } = require('../js/printed-text.js');
const marked = require('../js/vendor/marked.min.js');
const root = path.join(__dirname, '..', 'books');

test('wrapped items end before ordinary prose in both languages', () => {
  const en = normalize('Intro:\nr First line\ncontinued.\nr Second.\nNext prose.');
  const zh = normalize('特点：\nr 第一项。\nr 第二项。\n后续正文。');
  for (const [text, first, prose] of [[en, 'First line continued.', 'Next prose.'], [zh, '第一项。', '后续正文。']]) {
    const tokens = marked.lexer(text);
    const list = tokens.find(t => t.type === 'list');
    assert.equal(list.items.length, 2);
    assert.equal(list.items[0].text, first);
    assert.ok(tokens.some(t => t.type === 'paragraph' && t.text === prose));
  }
});

test('drop capitals and fenced code', () => {
  assert.equal(normalize('T\nraders act.\n```\nr literal\n```'), 'Traders act.\n```\nr literal\n```');
  assert.ok(normalize('<!-- PDF page 415 -->P\nrimary characteristics:').includes('Primary characteristics:'));
  assert.ok(normalize('<!-- PDF page 415 -->P\nrimary characteristics:').includes('<!-- PDF page 415 -->\n\nPrimary'));
});

test('all chapters retain text and PDF page anchors', () => {
  const compact = s => s.replace(/\s/g, '');
  for (const book of fs.readdirSync(root, { withFileTypes: true }).filter(x => x.isDirectory())) {
    for (const lang of ['zh', 'en']) {
      const dir = path.join(root, book.name, lang, 'chapters');
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.md'))) {
        const original = fs.readFileSync(path.join(dir, name), 'utf8');
        const result = normalize(original);
        const expected = original.replace(/^ {0,3}r[ \t]+(?=\S)/gm, '- ');
        assert.ok(compact(result) === compact(expected), `${book.name}/${lang}/${name}: text changed`);
        const markers = s => s.match(/<!--\s*PDF page \d+\s*-->/gi) || [];
        assert.deepEqual(markers(result), markers(original), `${lang}/${name}: page anchors changed`);
        // Page anchors must remain top-level blocks for bilingual alignment.
        const html = marked.parse(result);
        for (const marker of markers(result)) assert.ok(html.includes(marker), `${lang}/${name}: missing anchor`);
      }
    }
  }
});
