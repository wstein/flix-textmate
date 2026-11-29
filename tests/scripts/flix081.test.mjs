import test from 'node:test';
import assert from 'node:assert/strict';
import { ANNOTATIONS, KEYWORDS } from '../../src/typescript/lexicon.generated.ts';

test('Flix 0.81 annotation and library aliases have the correct lexical classes', () => {
  assert.ok(ANNOTATIONS.includes('NoSubEff'));
  assert.ok(KEYWORDS.includes('Static'));
  for (const name of ['Global', 'Read', 'Write']) {
    assert.ok(!KEYWORDS.includes(name), `${name} is a library alias, not a keyword`);
  }
});
