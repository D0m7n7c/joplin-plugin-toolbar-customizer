import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { FORMATS, FormatSpec, specFor, toggleFormat } from '../src/formats';

const format = (id: string) => FORMATS.find(f => f.id === id);

// Applies the edit to a string and returns the text plus the selection, with
// the selection marked as [ ] for readable assertions.
function run(doc: string, spec: FormatSpec): string {
	const from = doc.indexOf('[');
	const to = doc.indexOf(']') - 1;
	const text = doc.replace('[', '').replace(']', '');
	const edit = toggleFormat((a, b) => text.slice(a, b), text.length, from, to, spec);
	let out = text;
	for (const change of [...edit.changes].sort((a, b) => b.from - a.from)) {
		out = out.slice(0, change.from) + change.insert + out.slice(change.to);
	}
	return `${out.slice(0, edit.anchor)}[${out.slice(edit.anchor, edit.head)}]${out.slice(edit.head)}`;
}

test('wraps the selection and keeps the text selected', () => {
	const spec = specFor(format('strikethrough'), true);
	assert.equal(run('a [word] b', spec), 'a ~~[word]~~ b');
});

test('second click removes the markers again', () => {
	const spec = specFor(format('strikethrough'), true);
	assert.equal(run('a ~~[word]~~ b', spec), 'a [word] b');
});

test('removes markers that are part of the selection', () => {
	const spec = specFor(format('highlight'), true);
	assert.equal(run('a [==word==] b', spec), 'a [word] b');
});

test('empty selection inserts markers with the cursor between them', () => {
	const spec = specFor(format('highlight'), true);
	assert.equal(run('a [] b', spec), 'a ==[]== b');
});

test('uses HTML when the short syntax is switched off', () => {
	assert.equal(run('[x]', specFor(format('superscript'), false)), '<sup>[x]</sup>');
	assert.equal(run('[x]', specFor(format('subscript'), false)), '<sub>[x]</sub>');
	assert.equal(run('[x]', specFor(format('underline'), false)), '<u>[x]</u>');
	assert.equal(run('[x]', specFor(format('highlight'), false)), '<mark>[x]</mark>');
});

test('strikethrough has no HTML variant and always uses ~~', () => {
	assert.equal(run('[x]', specFor(format('strikethrough'), false)), '~~[x]~~');
});

test('toggles off either spelling, whichever setting is active', () => {
	const underlineMd = specFor(format('underline'), true);
	assert.equal(run('<u>[x]</u>', underlineMd), '[x]');
	assert.equal(run('<ins>[x]</ins>', underlineMd), '[x]');
	const underlineHtml = specFor(format('underline'), false);
	assert.equal(run('++[x]++', underlineHtml), '[x]');
});

test('subscript "~" does not match inside strikethrough "~~"', () => {
	const sub = specFor(format('subscript'), true);
	assert.equal(run('~~[x]~~', sub), '~~~[x]~~~');
	assert.equal(run('[~~x~~]', sub), '~[~~x~~]~');
});

test('subscript "~" is removed when it really is a subscript', () => {
	const sub = specFor(format('subscript'), true);
	assert.equal(run('H~[2]~O', sub), 'H[2]O');
});
