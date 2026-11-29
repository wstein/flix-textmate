#!/usr/bin/env node
/**
 * Asserts that identifiers which are *not* Flix keywords receive no scope at all.
 *
 * `vscode-tmgrammar-test` cannot express this. Its negative assertions compare with
 * `token.scopes.includes(scope)` — exact string equality — so `- keyword` passes against a
 * token scoped `keyword.control.flix` and proves nothing. A hand-written exclusion list of
 * every scope the grammar assigns would work, but would silently weaken each time a scope
 * is added.
 *
 * This check instead asserts the real property: the token carries `source.flix` and nothing
 * else. It cannot go stale.
 *
 * The subjects are the seven keywords the incumbent grammar declares that
 * `Lexer.Keywords` has never contained, plus name forms that a `\b`-anchored keyword rule
 * would wrongly match. See docs/DEFECTS.md.
 */

import { loadGrammar, tokenize } from './tokenize.mjs';

/**
 * Each subject declares the substring that must carry no scope.
 *
 * The claim is about the name or number, not about neighbouring punctuation: in `let!`
 * the `!` is legitimately `keyword.operator.flix` when it stands alone, and what matters
 * is that `let` is not a keyword there. Asserting over the whole subject would conflate
 * the two and make the check fail for the wrong reason.
 */
const MUST_BE_UNSCOPED = [
  // Phantom keywords carried by the incumbent grammar.
  { text: 'dbg', why: 'not in Lexer.Keywords' },
  { text: 'typematch', why: 'not in Lexer.Keywords' },
  { text: 'resume', why: 'not in Lexer.Keywords' },
  { text: 'branch', why: 'not in Lexer.Keywords' },
  { text: 'jumpto', why: 'not in Lexer.Keywords' },
  { text: 'without', why: 'not in Lexer.Keywords' },
  { text: 'opaque', why: 'not in Lexer.Keywords' },
  // Removed from Lexer.Keywords in Flix 0.79.
  { text: 'law', why: 'ordinary name since Flix 0.79' },
  { text: 'lawful', why: 'ordinary name since Flix 0.79' },
  {
    text: 'law reflexivity: Bool',
    subject: 'reflexivity',
    why: 'law no longer introduces a declaration',
  },
  // Prelude type aliases are ordinary names, not lexer keywords.
  { text: 'Global', why: 'library type alias' },
  { text: 'Read', why: 'library type alias' },
  { text: 'Write', why: 'library type alias' },
  // Names that merely start with, or extend, a keyword. Lexer.acceptIfKeyword rejects a
  // keyword when the next character is a name character (Lexer.isNameChar).
  { text: 'let!', why: '`!` is a name character, so this is one name' },
  { text: 'def$', why: '`$` is a name character' },
  { text: 'case_', why: '`_` is a name character' },
  { text: 'xor1', why: 'a digit is a name character' },
  { text: 'defer', why: 'merely starts with `def`' },
  { text: 'valve', why: 'merely starts with `val`' },
  { text: 'val!', subject: 'val', why: '`!` is a name character' },
  { text: 'iffy', why: 'merely starts with `if`' },
  { text: 'newtype', why: 'merely starts with `new`' },
  // Malformed literals. `Lexer.isNumberLikeChar` folds any trailing `[0-9A-Za-z_.]` into
  // the same erroneous token, so the grammar must not scope the valid-looking prefix.
  { text: '32q', why: 'an invalid suffix is part of the same number token' },
  { text: '1__2', why: 'the digit separator is `[0-9]+(_[0-9]+)*`, not `(_*[0-9])*`' },
  { text: '0xZZ', why: 'no hex digits follow `0x`' },
  {
    text: '1.0.5',
    subject: '1',
    why: 'a second `.` continues the same erroneous number token',
  },
  // `$` and `_` are name characters, so a name containing one is a single token.
  // Lexer.acceptName's docstring cites Java inner-class spellings as why `$` is included.
  { text: 'Map$Entry', why: 'a Java inner-class name is one NameUppercase token' },
  { text: 'HttpClient$Redirect', why: 'as above; appears in Net/HttpLayer.flix' },
  { text: '9x?', why: 'isNumberLikeChar folds the trailing letters into one bad number' },
];

const grammar = await loadGrammar();
const problems = [];

for (const { text, subject = text, why } of MUST_BE_UNSCOPED) {
  const start = text.indexOf(subject);
  if (start === -1) {
    throw new Error(
      `Subject ${JSON.stringify(subject)} not found in ${JSON.stringify(text)}`,
    );
  }
  const end = start + subject.length;

  for (const token of tokenize(grammar, text)) {
    // Only tokens overlapping the declared subject are in scope for the claim.
    if (token.endIndex <= start || token.startIndex >= end) continue;
    const extra = token.scopes.filter((scope) => scope !== 'source.flix');
    if (extra.length > 0) {
      problems.push(
        `${JSON.stringify(text)} (${why}): ` +
          `token ${JSON.stringify(token.text)} unexpectedly scoped ${extra.join(', ')}`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error('Unscoped-identifier check failed:\n');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`Unscoped-identifier check passed (${MUST_BE_UNSCOPED.length} subjects).`);
