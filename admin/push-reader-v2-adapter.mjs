import {parsePushReaderV2, serializePushReaderV2} from './vendor/push-reader-v2.mjs';

const V1_SCHEMA = 'luach.push-reader';
const V2_SCHEMA = 'luach.push-reader';
const V1_SIZES = new Set(['small', 'normal', 'large']);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sameInlineFormat(left, right) {
  return ['bold', 'italic', 'underline', 'size', 'href'].every(key => left[key] === right[key]);
}

function safeHttpsHref(value) {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw || raw.length > 2048 || /[\p{Cc}\p{White_Space}\\"<>`]/u.test(raw) || /%(?![a-f0-9]{2})/i.test(raw)) return '';
  const match = /^https:\/\/([^/?#]+)(.*)$/i.exec(raw);
  if (!match || match[1].includes('@')) return '';
  const authority = match[1], suffix = match[2];
  if (/(^|\/)(?:\.|%2e)(?:\.|%2e)?(?:\/|\?|#|$)/i.test(suffix)) return '';
  if (suffix && !['/', '?', '#'].includes(suffix[0])) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.href.length > 2048) return '';
    const host = url.hostname;
    if (host.startsWith('[')) {
      if (!/^\[[0-9a-f:.]+\]$/i.test(host)) return '';
    } else if (!host.includes('.') || host.length > 253 || host.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return '';
    return url.href;
  } catch {
    return '';
  }
}

function plainFromV1(value) {
  if (!isObject(value) || value.schema !== V1_SCHEMA || value.version !== 1 || !Array.isArray(value.blocks) || !value.blocks.length || value.blocks.length > 500) return null;
  const blocks = [];
  let textLength = 0;
  for (const block of value.blocks) {
    if (!isObject(block) || block.type !== 'paragraph' || !Array.isArray(block.runs) || !block.runs.length || block.runs.length > 500) return null;
    const runs = [];
    let text = '';
    for (const run of block.runs) {
      if (!isObject(run) || typeof run.text !== 'string' || (run.bold !== undefined && typeof run.bold !== 'boolean') || (run.italic !== undefined && typeof run.italic !== 'boolean') || (run.size !== undefined && !V1_SIZES.has(run.size))) return null;
      const clean = {...run, ...(run.href ? {href: safeHttpsHref(run.href)} : {})};
      if (run.href && !clean.href) return null;
      runs.push({text: run.text, ...(run.bold !== undefined ? {bold: run.bold} : {}), ...(run.italic !== undefined ? {italic: run.italic} : {}), ...(run.size ? {size: run.size} : {}), ...(clean.href ? {href: clean.href} : {})});
      text += run.text;
      textLength += run.text.length;
      if (textLength > 50000) return null;
    }
    blocks.push({type: 'paragraph', align: 'start', direction: 'rtl', runs});
  }
  return {schema: V2_SCHEMA, version: 2, blocks};
}

export function plainTextForDocument(document) {
  const plain = serializePushReaderV2(document);
  return plain === null && isBlankEditorDocument(document) ? '' : plain;
}

function isBlankEditorDocument(document) {
  return isObject(document) && document.schema === V2_SCHEMA && document.version === 2 && Array.isArray(document.blocks) && document.blocks.length === 1 && document.blocks[0]?.type === 'paragraph' && ['start','center'].includes(document.blocks[0]?.align) && document.blocks[0]?.direction === 'rtl' && Array.isArray(document.blocks[0]?.runs) && document.blocks[0].runs.length === 1 && document.blocks[0].runs[0]?.text === '';
}

export function parseReaderDocument(document, plainContent) {
  if (plainContent === '' && isBlankEditorDocument(document)) return document;
  const parsedV2 = parsePushReaderV2(document, plainContent);
  if (parsedV2) return parsedV2;
  const convertedV1 = plainFromV1(document);
  return convertedV1 && serializePushReaderV2(convertedV1) === plainContent ? convertedV1 : null;
}

function blockAttrs(block) {
  const direction = block.direction;
  const align = block.align === 'center' || block.align === 'justify'
    ? block.align
    : block.align === 'start' ? (direction === 'rtl' ? 'right' : 'left')
      : (direction === 'rtl' ? 'left' : 'right');
  const attrs = {direction, align, pushDirection: block.direction, pushAlign: block.align};
  if (block.type === 'heading') attrs.header = block.level;
  if (block.type === 'quote') attrs.blockquote = true;
  if (block.type === 'list-item') {
    attrs.list = block.list.kind === 'number' ? 'ordered' : 'bullet';
    if (block.list.depth) attrs.indent = block.list.depth;
    attrs.pushMarker = block.list.marker;
  }
  return attrs;
}

function inlineAttrs(run) {
  const attrs = {};
  if (run.bold) attrs.bold = true;
  if (run.italic) attrs.italic = true;
  if (run.underline) attrs.underline = true;
  if (run.size && run.size !== 'normal') attrs.size = run.size;
  if (run.href) attrs.link = run.href;
  return attrs;
}

export function documentToDelta(document) {
  if (isBlankEditorDocument(document)) return {ops: [{insert: '\n', attributes: blockAttrs(document.blocks[0])}]};
  const parsed = parsePushReaderV2(document, serializePushReaderV2(document));
  if (!parsed) return null;
  const ops = [];
  for (const block of parsed.blocks) {
    for (const run of block.runs) {
      const attrs = inlineAttrs(run);
      const parts = run.text.split('\n');
      parts.forEach((part, index) => {
        if (part) ops.push({insert: part, ...(Object.keys(attrs).length ? {attributes: attrs} : {})});
        if (index < parts.length - 1) ops.push({insert: {pushReaderBreak: true}});
      });
    }
    ops.push({insert: '\n', attributes: blockAttrs(block)});
  }
  return {ops};
}

function normalizedInline(attributes = {}) {
  const result = {};
  if (attributes.bold === true) result.bold = true;
  if (attributes.italic === true) result.italic = true;
  if (attributes.underline === true) result.underline = true;
  if (['small', 'large'].includes(attributes.size)) result.size = attributes.size;
  const href = safeHttpsHref(attributes.link);
  if (href) result.href = href;
  return result;
}

export function deltaToDocument(delta) {
  if (!isObject(delta) || !Array.isArray(delta.ops)) return null;
  const blocks = [];
  let runs = [];
  let lineAttrs = {};
  let totalRuns = 0;
  let previousListKind = '';
  let previousListDepth = -1;
  let previousListMarker = '';
  const append = (text, attributes) => {
    if (!text) return;
    const format = normalizedInline(attributes);
    const last = runs[runs.length - 1];
    if (last && sameInlineFormat(last, format)) last.text += text;
    else runs.push({text, ...format});
    totalRuns += 1;
  };
  const flush = attributes => {
    const block = {type: 'paragraph', align: ['start','center','end','justify'].includes(attributes.pushAlign) ? attributes.pushAlign : 'start', direction: attributes.pushDirection === 'ltr' || attributes.direction === 'ltr' ? 'ltr' : 'rtl', runs: runs.length ? runs : [{text: ''}]};
    const direction = block.direction;
    if (attributes.header === 1 || attributes.header === 2) { block.type = 'heading'; block.level = attributes.header; }
    else if (attributes.blockquote) block.type = 'quote';
    if (!['start','center','end','justify'].includes(attributes.pushAlign)) {
      if (attributes.align === 'center') block.align = 'center';
      else if (attributes.align === 'justify') block.align = 'justify';
      else if (attributes.align === 'left') block.align = direction === 'rtl' ? 'end' : 'start';
      else if (attributes.align === 'right') block.align = direction === 'rtl' ? 'start' : 'end';
    }
    if (attributes.list === 'bullet' || attributes.list === 'ordered') {
      block.type = 'list-item';
      const depth = Number.isInteger(attributes.indent) ? Math.max(0, Math.min(2, attributes.indent)) : 0;
      const kind = attributes.list === 'ordered' ? 'number' : 'bullet';
      const explicitMarker = /^[1-9][0-9]{0,3}\.$/.test(attributes.pushMarker || '') ? attributes.pushMarker : '';
      const marker = kind === 'bullet' ? '•' : explicitMarker || (previousListKind === kind && previousListDepth === depth && /^[1-9][0-9]{0,3}\.$/.test(previousListMarker) ? `${Math.min(9999, Number.parseInt(previousListMarker, 10) + 1)}.` : '1.');
      block.list = {kind, depth, marker};
      previousListKind = kind;
      previousListDepth = depth;
      previousListMarker = marker;
    }
    else { previousListKind = ''; previousListDepth = -1; previousListMarker = ''; }
    blocks.push(block);
    runs = [];
  };
  for (const op of delta.ops) {
    if (typeof op?.insert === 'string') {
      let remaining = op.insert;
      while (remaining) {
        const newline = remaining.indexOf('\n');
        if (newline < 0) { append(remaining, op.attributes); break; }
        if (newline > 0) append(remaining.slice(0, newline), op.attributes);
        lineAttrs = op.attributes || {};
        flush(lineAttrs);
        remaining = remaining.slice(newline + 1);
      }
    } else if (op?.insert && op.insert.pushReaderBreak === true) append('\n', op.attributes);
  }
  // Quill keeps a final empty line as its document terminator. It is not a user-authored paragraph.
  if (runs.length) flush(lineAttrs);
  if (blocks.length > 1 && blocks[blocks.length - 1].runs.length === 1 && blocks[blocks.length - 1].runs[0].text === '' && blocks[blocks.length - 1].type === 'paragraph') blocks.pop();
  if (!blocks.length || totalRuns > 2500) return null;
  const document = {schema: V2_SCHEMA, version: 2, blocks};
  const plain = serializePushReaderV2(document);
  return plain === null && !isBlankEditorDocument(document) ? null : document;
}

export function safeHttpsLink(value) {
  return safeHttpsHref(value);
}
