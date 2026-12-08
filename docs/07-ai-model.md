# AI model (outline)

**Starts when** the ledger is in daily use. Expand this file then.

**First feature only:** turn a typed Swahili sentence into a draft entry that the shopkeeper confirms. Voice comes later.

## Steps

1. Collect about 100 real sentences, each with the correct entry. Collection can start during shop visits, without customer names.
2. Test two or three ready-made models whose licences allow commercial use.
3. Set the accuracy and speed needed before testing.
4. Fine-tune only if they fall short, keeping the 100 test sentences out of training.
5. Measure speed on the server that would be used.

## Rules

- The model never calculates totals or balances, and never saves on its own.
- Recording money works without the model.
- Reminders and summaries use fixed templates, not generated text.
