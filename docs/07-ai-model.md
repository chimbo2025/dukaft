# AI model: Swahili entry assistant

**Status:** planned 9 December 2026. The screens and the backend are built first; the AI model is chosen, trained and plugged in last (task 6), when real sentences from shops are available.

**First feature only:** the shopkeeper types a Swahili sentence, for example _"nimeuza sukari 3000 kwa mpesa"_, and gets a draft entry in the normal form, which they check and save. Voice comes later.

## Rules

- The assistant only fills in the form. Nothing is saved until the shopkeeper presses save, and the normal checks run as for any entry.
- The model never calculates totals or balances.
- Recording money works without the assistant, offline and online.
- Reminders and summaries use fixed templates, not generated text.

## Decisions (9 December 2026)

- **One reader, on the server.** The phone and the web both send the sentence to `POST shops/<shop>/draft`. The server holds the reader, so the model can be changed later without changing the app. The phone needs a connection for this; offline, the box says so and the form works as always.
- **A placeholder reader until the model.** Until task 6, the server uses a rule-based reader of common shop sentences (sales by cash, mobile money or credit, repayments, expenses and stock, household use, moving money between cash and mobile money). It is the baseline the model has to beat. The reader is behind one small interface, so the model replaces it in one place.
- **What the reader returns:** the entry in the phone's record shape, the customer it matched from the shop's own customer list, what it could not understand, and whether it is sure. It never invents a customer: an unknown name is returned as a name to add.
- **Sentences become examples for training.** When a draft is saved, the app sends the sentence, the draft and the entry as saved. The server keeps them as examples, with customer names replaced by `<mteja>` and phone numbers removed. Platform staff can list and export them (JSON Lines) from the admin panel. Examples never go into a repository.
- **A test set and a score.** `tests/fixtures/draft_sentences.json` in the backend holds sample sentences with the right entries (written by us, not from shops, until real ones arrive). `python manage.py evaluate_reader` prints how many the reader gets right, by kind. The same score decides whether a model is better (task 6).
- **The model goes last (9 December 2026).** Task 6, the model and everything that comes with it, is skipped until every other part of the system is implemented. Until then the rule-based reader stays in use.
- **Package feature `assistant`:** packages can include or leave out the assistant, like other features. The default package includes it.

## Tasks

- [x] **1. Server: the reader and the draft endpoint.** The reader interface, the rule-based reader, `POST shops/<shop>/draft`, the `assistant` package feature.
      _Check:_ tests: each kind of entry is read from typical sentences; amounts like "3,000", "elfu 3" and "3k"; a known customer is matched, an unknown one is returned as a name; nothing is saved.
- [x] **2. Server: examples and the score.** Saving examples with names masked, the admin list and export, the test set and `evaluate_reader`.
      _Check:_ tests: names and phone numbers are masked; export gives one JSON line per example; the reader scores at least the agreed baseline on the test set.
- [x] **3. Web: write it in words.** A box on the records page; the draft opens the normal add form filled in; saving sends the example.
      _Check:_ in Chrome: a typed sentence becomes a filled sale form, saved after checking.
- [x] **4. Phone: write it in words.** The same on the Add screen of a linked phone, with the offline message.
      _Check:_ in Chrome at phone size: a typed sentence becomes a filled form; offline, the box explains and the form still works.
- [x] **5. Collecting sentences on shop visits.** A short sheet for visits (sentences written as the shopkeeper would say them, no customer names), and a way to load them as examples. The sheet is [assistant-sentence-sheet.md](assistant-sentence-sheet.md); `python manage.py load_examples sheet.csv` loads it as examples from a visit, and `evaluate_reader --examples visit` scores the reader on them.
      _Check:_ a sheet of sentences loads into the examples.
- [ ] **6. The AI model (last).** With about 100 real sentences: set the accuracy and speed needed, test two or three ready-made models whose licences allow commercial use, fine-tune only if they fall short (keeping the test sentences out of training), measure speed on the server that will be used, and plug the best one in behind the reader interface.
      _Check:_ the model beats the rule-based reader on the test set and answers fast enough.

## Later

Voice entry; receipt photos; questions about the shop in Swahili.
