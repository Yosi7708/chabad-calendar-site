import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {deltaToDocument, documentToDelta, parseReaderDocument, plainTextForDocument, safeHttpsLink} from '../admin/push-reader-v2-adapter.mjs';
import {parsePushReaderV2} from '../admin/vendor/push-reader-v2.mjs';

const fixture = JSON.parse(await readFile(new URL('./fixtures/push-reader-v2.json', import.meta.url), 'utf8'));

test('Core V2 golden fixtures convert to and from editor Delta without changing fallback or list markers', () => {
  for (const row of fixture.valid) {
    const document = parseReaderDocument(row.document, row.plain);
    assert.ok(document, row.name);
    assert.equal(plainTextForDocument(document), row.plain, row.name);
    const delta = documentToDelta(document);
    assert.ok(delta, row.name);
    const roundTrip = deltaToDocument(delta);
    assert.ok(roundTrip, row.name);
    assert.equal(plainTextForDocument(roundTrip), row.plain, row.name);
    const sourceMarkers = row.document.blocks.filter(block => block.type === 'list-item').map(block => block.list.marker);
    const resultMarkers = roundTrip.blocks.filter(block => block.type === 'list-item').map(block => block.list.marker);
    assert.deepEqual(resultMarkers, sourceMarkers, `${row.name}: marker metadata`);
    for (const source of row.document.blocks) {
      const matching = roundTrip.blocks.find(block => block.type === source.type && block.runs.map(run => run.text).join('') === source.runs.map(run => run.text).join(''));
      assert.ok(matching, `${row.name}: block retained`);
      if (source.type === 'list-item') assert.deepEqual(matching.list, source.list);
    }
  }
});

test('V1 reader documents import as V2 and keep legacy plain content and existing inline styles', () => {
  const legacy = {schema:'luach.push-reader', version:1, blocks:[
    {type:'paragraph', runs:[{text:'כותרת ',bold:true},{text:'נטוי',italic:true,size:'large'}]},
    {type:'paragraph', runs:[{text:'שורה א\nשורה ב'}]},
  ]};
  const plain = 'כותרת נטוי\n\nשורה א\nשורה ב';
  const imported = parseReaderDocument(legacy, plain);
  assert.equal(imported?.version, 2);
  assert.equal(plainTextForDocument(imported), plain);
  assert.equal(imported.blocks[0].runs[1].italic, true);
  assert.equal(imported.blocks[0].runs[1].size, 'large');
  assert.equal(parsePushReaderV2(imported, plain)?.version, 2);
});

test('explicit start alignment and direction survive default Quill normalization', () => {
  const source = {schema:'luach.push-reader',version:2,blocks:[
    {type:'paragraph',align:'start',direction:'ltr',runs:[{text:'English'}]},
    {type:'paragraph',align:'end',direction:'rtl',runs:[{text:'עברית'}]},
  ]};
  const plain = 'English\n\nעברית';
  const delta = documentToDelta(source);
  const firstLine = delta.ops.find(op => op.insert === '\n');
  assert.equal(firstLine.attributes.pushAlign, 'start');
  assert.equal(firstLine.attributes.pushDirection, 'ltr');
  assert.deepEqual(deltaToDocument(delta), source);
  assert.equal(plainTextForDocument(source), plain);
});

test('fresh ordered list items count upward, reset across depth or block boundaries, and honor explicit starts', () => {
  const plainList = deltaToDocument({ops:[{insert:'א\nב\nג\n',attributes:{list:'ordered'}}]});
  assert.deepEqual(plainList.blocks.map(block=>block.list.marker), ['1.','2.','3.']);
  assert.equal(plainTextForDocument(plainList), '1. א\n2. ב\n3. ג');
  const nested = deltaToDocument({ops:[
    {insert:'א\n',attributes:{list:'ordered',pushMarker:'7.'}},
    {insert:'ב\n',attributes:{list:'ordered'}},
    {insert:'ג\n',attributes:{list:'ordered',indent:1}},
    {insert:'ד\n',attributes:{list:'ordered',indent:1}},
    {insert:'ה\n',attributes:{list:'ordered'}},
    {insert:'סוף\n'},
    {insert:'ו\n',attributes:{list:'ordered'}},
  ]});
  assert.deepEqual(nested.blocks.filter(block=>block.type==='list-item').map(block=>block.list.marker), ['7.','8.','1.','2.','1.','1.']);
  assert.equal(plainTextForDocument(nested), '7. א\n8. ב\n  1. ג\n  2. ד\n1. ה\n\nסוף\n\n1. ו');
});

test('Invalid v2, unsafe links and blank-editor state fail closed or stay local-only', () => {
  const bad = fixture.invalid.find(row => row.name === 'unsafe link').document;
  assert.equal(parseReaderDocument(bad, 'link'), null);
  assert.equal(safeHttpsLink('javascript:alert(1)'), '');
  assert.equal(safeHttpsLink('https://user:pw@example.org'), '');
  assert.equal(safeHttpsLink('https://example.org/read'), 'https://example.org/read');
  const blank = {schema:'luach.push-reader',version:2,blocks:[{type:'paragraph',align:'start',direction:'rtl',runs:[{text:''}]}]};
  assert.deepEqual(documentToDelta(blank), {ops:[{insert:'\n',attributes:{direction:'rtl',align:'right',pushDirection:'rtl',pushAlign:'start'}}]});
  assert.equal(plainTextForDocument(blank), '');
  assert.equal(parseReaderDocument(blank, ''), blank);
});

test('HTTPS targets share the strict schedule and immediate destination boundaries', () => {
  assert.equal(safeHttpsLink('https://example.org'), 'https://example.org/');
  assert.equal(safeHttpsLink('https://example.org:65535/path?q=one#two'), 'https://example.org:65535/path?q=one#two');
  assert.equal(safeHttpsLink('https://example.org:443/path'), 'https://example.org/path');
  const hebrewPath = 'https://he.wikipedia.org/wiki/שבת';
  assert.equal(safeHttpsLink(hebrewPath), new URL(hebrewPath).href, 'valid Hebrew paths are normalized by WHATWG URL');
  const rawIdn = 'https://עברית.ישראל/דף';
  assert.equal(safeHttpsLink(rawIdn), new URL(rawIdn).href, 'valid IDNs are normalized to their URL host form');
  for (const value of ['https://user:pass@example.org/path', 'https://example..org/path', 'https://example.org:70000/path', 'https://example.org/a/../b', 'https://example.org/path with spaces', 'https://example.org/%zz']) assert.equal(safeHttpsLink(value), '', value);
  assert.equal(safeHttpsLink('https://example.org/' + 'a'.repeat(2028)), 'https://example.org/' + 'a'.repeat(2028));
  assert.equal(safeHttpsLink('https://example.org/' + 'a'.repeat(2029)), '');
});
