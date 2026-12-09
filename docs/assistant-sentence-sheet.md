# Sentence sheet for shop visits

For collecting real sentences for the entry assistant ([07-ai-model.md](07-ai-model.md), task 5). On a visit, ask the shopkeeper to say what they would write for each thing that happened today, in their own words, and write it down exactly as said. Then fill in what the entry should be.

## Rules

- **No customer names.** Where a name is said, write `[mteja]` instead: "[mteja] amekopa unga elfu tatu".
- **No phone numbers.** Leave them out. (Any left in are replaced by `<simu>` when loaded.)
- Write the sentence as said: spelling, slang, numbers in words or digits, M-Pesa or "simu", all as the shopkeeper said them. Don't correct it.
- One sentence per row. Aim for a mix: sales, credit sales, repayments, expenses, household use and moving money to or from the phone.
- Ask the shopkeeper before writing anything down, and tell them the sentences are used to teach the app, without their name or their shop's.

## Columns

Save the sheet as CSV (UTF-8) with this first row:

```
sentence,type,description,amount,paid,method,customer,category,form,from,to
```

| Column      | What to write                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| sentence    | What the shopkeeper said, with `[mteja]` for any name.                                                  |
| type        | `sale`, `repayment`, `expense`, `household` or `transfer`.                                              |
| description | What was sold or bought ("sukari kilo mbili"). Empty for repayments and transfers.                      |
| amount      | The total in shillings, digits only (5000).                                                             |
| paid        | Sales only: how much was paid now. Empty means all of it, or nothing when a customer is named.          |
| method      | `cash` (or empty) or `simu` for mobile money.                                                           |
| customer    | `ndiyo` when a customer is named (credit sales and repayments).                                         |
| category    | Expenses: `mzigo` for stock, empty for running costs.                                                   |
| form        | Household use: `bidhaa` for goods taken from the shop, empty for money.                                 |
| to          | Transfers: `cash` when money comes from the phone into the drawer, empty when cash goes onto the phone. |

The `from` column can stay empty; it follows from `to`.

## Example

```
sentence,type,description,amount,paid,method,customer,category,form,from,to
nimeuza sukari kilo mbili elfu tano,sale,sukari kilo mbili,5000,,,,,,,
[mteja] amekopa unga elfu tatu,sale,unga,3000,,,ndiyo,,,,
amelipa deni elfu mbili kwa simu,repayment,,2000,,simu,ndiyo,,,,
nimenunua mzigo wa soda elfu ishirini,expense,soda,20000,,,,mzigo,,,
nimetoa elfu kumi kwa nyumbani,household,,10000,,,,,,,
nimeweka elfu hamsini kwenye simu,transfer,,50000,,,,,,,
```

## Loading a sheet

In the backend:

```
python manage.py load_examples sheet.csv --dry-run   # check: rows that can't be read are listed by line
python manage.py load_examples sheet.csv             # save them as examples from a shop visit
python manage.py evaluate_reader --examples visit --show-wrong
```

The sheet itself holds no names, but keep it with the exported examples, out of any repository.
