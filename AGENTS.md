# Rules for the code

How to run, check and deploy the app: `README.md`.

## Where the code goes

`apps/web` is the whole app: Nuxt without SSR and Hono inside it. `apps/asr` is the speech recognition, a small Rust program around tinyasr (GPL-3.0). `deploy` holds Docker and the settings.

| What | Where |
| --- | --- |
| API client, formats, the language, no state | `app/lib` |
| Requests and state | `app/composables`: nothing else calls the API |
| Buttons, fields and other primitives on Reka UI | `app/components/ui` |
| Parts of a section | `app/components/<section>` |
| Pages and the frames around them | `app/pages`, `app/layouts` |
| Words of the interface | `app/locales` |
| Shared by the app and the server | `shared` |
| Database, storage of files, sign-in, rights, errors | `server/core` |
| A feature of the server | `server/features/<feature>`: `routes.ts` (HTTP), `service.ts` (logic), `store.ts` (SQL) |
| Background jobs | `server/worker.ts`, a process of its own |
| Migrations | `server/migrations`: only `task db:generate -- name`, never edit a finished one |
| Manifest, splash screens, service worker | `pwa.ts` |
| Tests | `tests`: the server and everything without a screen. `tests/app`: composables in the browser of `browser.ts`. `tests/model.ts` plays the answers of the model |

- A layer imports only the layers below it. `.dependency-cruiser.mjs` enforces this.
- Import our own files explicitly. Auto-import is only for Vue, Nuxt and Reka UI.
- Never name a folder `server/modules`: Nitro runs its files during the build.

## Style

- Code, comments, tests, prompts, docs and commits are in English. Russian stays only in `app/locales/ru.json` and in data: patterns, examples for the model, texts in tests.
- A comment says why, not what.
- Colors, shadows and the page width are tokens in `app/assets/main.css`, not numbers in the markup.
- The app is light and dark, so no `bg-white` and no `ink` as a background: `page`, `panel` over it, `raised` on a surface, `fill` under white words, `shade` over a picture. `app/lib/theme.ts` repeats `page` and `soft` for the bar of a phone: change both.
- Everything that pops up at a button is `AppPopover`, `AppMenu` or `AppSelect`: they draw the arrow that points at the button. At a place without a button, as at selected words, it is `AppBubble`.
- A list that is loading or has failed to load shows `AppLoading` with its retry button, not the words for an empty list.
- Icons are Tabler. The name of the app is lower-case, `глава` in Russian and `glava` in English: `common.appName`, `AppLogo` and `pwa.ts`.
- Commits: `type(scope): what is done`, lower-case. The scopes are in `.commitlintrc.yaml`.

## Words and languages

- No text for people in the code. Every phrase is a key in both `app/locales/ru.json` and `app/locales/en.json`; `tests/locales.test.ts` compares them and finds unused keys.
- Take `t` from `~/lib/i18n`, not from `useI18n`. Call it in a template, a `computed` or a function: a constant keeps the old language after a switch. A list outside of a component holds a `MessageKey`, and the view translates it.
- Numbers with words go through `count`, the forms are split by ` | `: three in Russian, two in English. Numbers, dates, sizes and years go through `app/lib/format.ts`.
- Only `useLocale` changes the language: the choice of the person, then the languages of the browser, then English. Never reload the page for it, that cuts off the audio.
- The server knows no languages. It refuses with a code, and the app finds the words under `refusals`.
- Texts are short and polite. Russian ones use «вы» and no words that depend on gender.

## Server

- The server checks the rights: `allow('admin', 'editor')` on the route. `roles` of a page only hide it. Every new right needs a test.
- A refusal is `refusal(status, 'code', values?)`, the codes are in `shared/refusals.ts`. The app shows it with `useAction` and `AppRefusal`.
- A request body is up to 10 MB; only `/api/uploads` and `/api/moving` take more. The limit is in `server/app.ts`.
- A new page or folder at the root of the site needs its word in `shared/handles.ts`, or a person could take it as a short link.
- Tell the type of a foreign file by its first bytes, never by letting ffmpeg open it: ffmpeg opens playlists too, and those read files of the server. A recording goes to it only through `storage.withFile` and `soundInput`. Filters must work in ffmpeg 7.1 from Docker and in the current one from Homebrew.
- Only `server/core/storage.ts` knows where a file lies, on the disk or in S3. Write to `storage.temporary` and hand the file over with `storage.place`, read through `storage.open`, and take `storage.withFile` for a program that needs a path. A path kept for later leads nowhere once the file has moved.
- An EPUB is foreign code. `server/plugins/content-policy.ts` forbids its scripts; add every new external address there.
- The answer of a model is a draft: a person checks and saves it. Only the answers in the reader go straight to the person.
- The model that answers in the reader gets the text only as far as the person has read, cut in `server/features/answers/text.ts`: it cannot give away what it has not seen. Never send it a whole book with a request to keep silent.
- In a request about a book the rules and the text come first and the same every time, the question last: the provider charges almost nothing for a beginning it has seen.
- Check new thresholds in `server/features/chapters` on a real recording, not only with tests.
- A year BC is negative in the database. Nothing uses the `bookmarks` table for now, do not drop it.

## App

- A list of books never comes whole: the server cuts it with `part` from `server/core/parts.ts` and names the `total`, the app holds it in `useParts`, and `AppMore` at its end asks for the next part. So count by `total`, and search on the server, not among the books that are here. Names of authors, genres and series do come whole, and `useGradually` draws them step by step.
- The audio lives in `usePlayer`, one `Audio` element for the whole app. The second one in `useSilence` only keeps an iPhone awake during a pause: start it before `audio.pause()`, never after, or the lock screen shows it instead of the book. Its time is milliseconds from the start of the book, in the database from the start of the file; `app/lib/timeline.ts` converts.
- Only the device that plays reports the place in the audio, and `server/features/player` decides whose word is right. Do not save a place around it: a forgotten tab would overwrite a newer one.
- A place in the text is the number of the EPUB section and the share of its letters before the place. `server/core/epub.ts` and `app/lib/bookText.ts` count letters the same way: change both.
- `readProgress` in `server/features/library/service.ts` chooses between the place in the text and in the audio: the newer one wins. An edition in requests is `textId`; older apps do not send it.
- `readingTime` in `app/lib/format.ts` depends on the page size in `server/core/epub.ts`: change both.
- foliate only cuts a book into pages. A book that is scrolled is one strip of all its sections, `app/lib/bookStrip.ts`: the frames near the screen are open, the others are boxes of the same height. A person never meets the end of a chapter, and nothing above the screen changes its height while the strip moves: an iPhone would stop it.
- `app/lib/bookPages.ts` counts pages in a second, hidden `foliate-paginator`, and the strip measures its sections in a hidden frame. Give both the same look, size and language as the book on the screen.
- A frame of a book inherits no styles of the page. Without `text-size-adjust` in `app/lib/epubStyle.ts` an iPhone that lies enlarges its text by itself, over the size the person has chosen.
- What can be done with selected words of a book is a button in `PickedMenu`, and `Picked` tells where they stand, for the server and for the page. A click on words waits for a second one before it turns the page: a double click selects.
- In a book listen to `touchend`: the iPhone sends no `click` on plain text.
- A request a book needs to open offline goes both into `pwa.ts` and `app/lib/caches.ts`. The service worker never reloads the page by itself.
- `shared/crop.ts` draws both the preview and the finished file with one matrix. `PublicPage` repeats the proportions of `shapes` in its classes: change both.
- The address of an uncropped picture goes only to its owner. `AppPicture` shows everything that may move.
- Bring a page to its top with `toTop` from `app/lib/scroll.ts`, never with `scrollTo(0, 0)`: an iPhone ignores that while less than the height of its clock is scrolled away.
- Since iOS 26 a page scrolls under the clock of an iPhone behind a blur of the system, tinted with the background of the document: `useBarColor` sets it, and `theme-color` for other browsers. Anything `fixed` or `sticky` across the top turns the blur into a flat fill, and a `backdrop-filter` there does too. So the reader lies under zero, and only a window where nothing scrolls holds a `bar-strip` in its colour. Check `BookBackdrop.vue` in both Chrome and Safari.

## Checks

- `task app:web:check` runs the format, linter, layers, unused code, types and tests at once. `task ci` adds what needs Docker: secrets, vulnerabilities, scripts and settings.
- Names of tasks are `group:action`, as `dev:up`. Every command of `Taskfile.yaml` goes through `tools/task/step.sh`, which draws it; its first lines list the modes.
- Run the linter only as `bun run lint`: under Node it sorts imports in another order.
- Open a change on the screen in a browser at the widths 1440 and 393, in both languages and both themes. Check the sound in the background and the installed app on a real iPhone.
- The version of Bun is repeated in `package.json`, `web.Dockerfile` and `README.md`; `task repo:check` compares them. Actions and images of others are pinned by hash.
- `overrides` in `apps/web/package.json` close vulnerabilities of dependencies. Remove a line when the package itself is updated.
