- Parental consent Release A (birth-date capture, coach set, guardian conversion, funnel, age-field removal) — plan awaiting approval
- Parental consent Release B (threshold config, server enforcement, staggered grace) — blocked on legal review
- Match monitoring — complete: both existing matches already converted; /match-analysis/me now uses cloud data, regression tests pass, authenticated create/reload/open/delete verified.
- Public light design — complete: nine requested pages, blog articles/comments and shared navigation updated; desktop/mobile checks passed, club assessment submitted with test addresses and result/contact flow verified; content and prices preserved. Not published.
- Front page footer and blue coach signup buttons — complete: mobile footer links, navigation to pricing, blue signup button and error-free rendering verified. Not published.

- Contact offers and outreach kit — complete: demo/trial UI and both real submissions verified, owner email sends confirmed, trial read back in authenticated admin, test rows deleted; 7 languages and offer tests pass. Outreach script/email and visually checked one-page PDF saved. Frontend not published.
- Club outreach automation — complete: admin-only curated personalization on Leads, all seven locales, editable script/email/overview, text download and visually checked one-page printable overview; authenticated flow and mobile fit verified, 6 tests pass. No automatic sending or cloud draft storage. Not published.
- Taekwondo competition rules — complete: library section, competitions link, help and changelog in 7 languages; type check clean, rules tests pass, phone checks in da/en/ar passed. Not published.


- Football step 1 — complete: profiles, safe position handling and general rules, club sport selectors, seven-language labels; typecheck clean, 64 tests pass, authenticated desktop/mobile create/save/reload verified, review clean. The unrelated consent-confirm test-loader blocker is now resolved. No migration or native/marketing changes.

- Football step 9 — player/parent events, answers, own effort and load, football parent attendance, former players, teams wording and help are verified at phone width in English, Danish and Arabic; access/retry checks and typecheck pass. Consent-confirm now has four isolated Vitest handler tests; the original live Deno integration flow remains available separately. Full suite passes: 35 test files, 395 tests. No publish or merge.

- Training-plan PDF language — complete: both downloads share localized export; typecheck clean, 466 tests pass; real da/en/ar PDFs downloaded at phone width and all nine pages inspected. Saved free text is preserved; no publish.

- Build a training day from the library — complete: athletes pick a weekday in the exercise library, collect exercises, adjust sets/reps and append them to their own active plan (a plan is created when none exists); 7 languages, help and changelog; 21 rule tests pass; flow checked at phone width in da and ar with the write intercepted. Not published.
