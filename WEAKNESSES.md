# Known weaknesses and gaps

Written honestly, most important first. "Not verified" means I did not run it, so do not assume it works.

## v1.1 (the reading-app update): read this first

A. **The new UI has never been seen on a screen.** Not on a phone, emulator or browser. What was checked: 388 unit and
   screen tests (mocked router), TypeScript, ESLint, `expo export --platform android` (all imports bundle), and a
   static review by a second agent that did not write the screens. Spacing, scroll feel, the Quotes pager's snap, font
   rendering, colour contrast in practice, and TalkBack are unverified. Expect small layout fixes after the first look.
B. **Open findings from that review, not fixed in this version:** some text sizes and a few spacings are written as
   numbers instead of theme values (the Feed, Quotes, book covers, tab bar); about ten spacings use 14 instead of 12 or 16;
   several screens call `router.push` directly instead of the shared navigator; there is no shared text-input component
   (six screens style their own); the editors have no load-error screen; a load error on a pushed screen has no Back button;
   some Settings labels still say "JSON" and "URL".
C. **Content was written by me, from memory, and not fact-checked by an expert.** 70 notes, 80 glossary terms, 62
   shortcuts, 59 book summaries and 127 quotes. Notes were checked by tests for shape, length and links, not for truth.
   Shortcuts differ by app version and keyboard layout. Book summaries are my own short descriptions, not the books' text,
   and may miss nuance. Quotes have named sources but I could not look each one up here; treat attributions as likely,
   not certain. AI notes go out of date fastest and are flagged.
D. **Content is smaller than first planned:** 127 quotes (not 150), 70 notes (10 to 15 per topic), and no wave 2 topics yet
   (Interview prep, Productivity, Money, Writing, more shortcuts and books).
E. **First launch now installs more:** the 35 command packs plus 14 content files. Not timed on a phone.

## Not verified on a real device or in a real build (from v1.0, partly out of date)

1. **v1.0 was built and installed** by GitHub Actions and the owner confirmed it works. v1.1 has not been built.
2. **The v1.1 APK has not been built** (no Android SDK here). It builds only through the release workflow on a `v1.1.0` tag.
3. **The on-device database path** was exercised by v1.0 on a phone, but the new migration (v1 to v2) was only tested on `better-sqlite3`.
   Upgrading an installed v1.0 keeps your data by design; take a backup first anyway.

## Content

5. **Starter pack content was written from memory and not executed.** I stuck to mainstream commands I am confident about,
   but I did not run every snippet. Some depend on versions: `git switch/restore` (Git 2.23+), Django 5.1's
   `CheckConstraint(condition=...)`, mikefarah `yq` v4 syntax, Node 18.11/20.6 flags, Tailwind v4 setup, recent
   scikit-learn. Android shortcuts vary by manufacturer. Treat the packs as a good start, and edit anything that is wrong for you.
6. **Study & Career is generic.** APA 7 rules are summarised, not exhaustive; check your institution's guide.
7. **Variable syntax collisions.** Any `{{simple_name}}` is treated as a fill-in variable, including in Postman or Go
   templates. The form lets you leave fields empty (the placeholder is kept), but it is still a prompt you may not want.
8. **Packs are not localised** and there is no pack for languages such as Java, C#, Go or Rust.

## Behaviour

9. **Search is basic.** FTS5 `unicode61` tokens with prefix matching: no stemming, no typo tolerance, no phrase or
   `OR` syntax. Punctuation splits tokens, so `.gitignore`, `c++` and `-i` become `gitignore`, `c` and `i`. The bm25 weights are my guess.
10. **Home filters show at most 500 items** and search at most 100. Fine for the starter data, but a very large
    imported library would be truncated silently.
11. **Pack updates match items by title.** Renaming an item in an upstream pack looks like remove + add, so its pin and
    usage are lost unless you had edited it. Imported JSON packs update only when `version` changes. tldr import handles a
    single page per URL, and its placeholder conversion is lossy (`{{path/to/file}}` becomes `{{path_to_file}}`; option
    placeholders like `{{[-o|--output]}}` always collapse to the short form).
12. **Merge import matches standalone items by title + body**, so a slightly edited copy is added as a new item.
    Backups do not include theme/font settings.
13. **Orphaned tags are never pruned** from the `tags` table (they do not show anywhere; harmless but they accumulate).
14. **No sync, no cloud backup, no encryption.** Backups are plain JSON. Android's own Auto Backup may or may not
    restore the database on a new phone; not tested.
15. **Everything runs on the JS thread**: the database calls are synchronous, and a 1 MB pack import or a large backup
    parse can briefly freeze the UI.

## Polish

16. No custom app icon, adaptive icon or splash screen (Expo defaults), and no tablet/landscape layout work.
17. Accessibility: roles and labels are set on interactive elements, but contrast, touch-target sizes and TalkBack
    order were not audited. The font-size setting scales the app's own text only (not system navigation headers).
18. The syntax highlighter is a heuristic tokenizer: no multi-line strings or nested constructs, and unknown
    languages fall back to a generic rule set.
19. Delete confirmations use the native `Alert`; there is no undo.
20. Screen tests render screens with a stand-in for `expo-router`, so real navigation (params, back stack, tab state) is untested.
