# Data model

**Status: implemented in `src/domain/` (task 3).** The phone stores records in this shape, and the backend will use the same one.

## Rules

- Money is a whole number of shillings on the phone and a decimal in the backend. Never floating-point arithmetic.
- Every record has a UUID made on the device.
- `businessDate` is the shop's date (`Africa/Dar_es_Salaam`), not the UTC date. It cannot be empty or in the future.
- Records are never edited or deleted. A mistake is voided, and a corrected record points to it.
- Balances and totals are calculated from records, not stored. A day closing keeps a snapshot of what was expected at that moment.

## Fields on every record

| Field          | Meaning                             |
| -------------- | ----------------------------------- |
| `id`           | UUID                                |
| `shopId`       | Shop that owns the record           |
| `businessDate` | `YYYY-MM-DD` in shop time           |
| `createdAt`    | Device timestamp                    |
| `voidedAt`     | Set when voided                     |
| `voidReason`   | Why                                 |
| `replacesId`   | The voided record this one corrects |

The backend adds `receivedAt` and `recordedBy`.

## Records

Every record has a `type` saying what it is. `method` is `cash` or `mobile`. Code: `src/domain/records.ts`.

| `type`            | Own fields                                                      | Notes                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sale`            | `description`, `total`, `paidCash`, `paidMobile`, `customerId?` | Unpaid part is credit and then needs a customer. May also carry `productId` and `quantity` ([10-products.md](10-products.md))                                                                 |
| `openingDebt`     | `customerId`, `amount`                                          | Debt copied from the notebook. Not a new sale                                                                                                                                                 |
| `repayment`       | `customerId`, `amount`, `method`                                | Cannot exceed the customer's balance in the pilot                                                                                                                                             |
| `expense`         | `description`, `amount`, `method`, `category`                   | `category`: `running` or `stock`. A `stock` purchase may carry `productId` and `quantity`, and `supplierId` with `owed` (bought on credit: only `amount − owed` leaves the drawer or account) |
| `supplierPayment` | `supplierId`, `amount`, `method`                                | Money paid to a supplier ([12-units-and-suppliers.md](12-units-and-suppliers.md)). Cannot exceed what is owed to that supplier                                                                |
| `withdrawal`      | `description`, `amount`, `form`, `method?`                      | Household use. `form`: `money` (needs `method`) or `goods`                                                                                                                                    |
| `transfer`        | `amount`, `from`, `to`                                          | Between cash and mobile money                                                                                                                                                                 |
| `dayClosing`      | `expectedCash`, `countedCash`, `note?`                          | One active closing per business date                                                                                                                                                          |

`Shop` (name, location, opening cash and its date) and `Customer` (name, phone optional) are the only records that can be edited. A sample shop for trying the app (three weeks of sales, credit, repayments and day closings for nine customers) has `demo: true`; the app shows a banner and offers to clear it, and it is never mixed with a real shop.

Checks before saving are in `src/domain/validation.ts`; they return every problem at once as error codes.

## Calculations

**Customer balance** = opening debts + unpaid parts of sales − repayments.

**Owed to a supplier** = unpaid parts (`owed`) of its stock purchases − payments to it.

**Expected cash** = last counted cash, plus since then:

- cash received from sales and repayments
- transfers into cash
- minus cash expenses (only the part paid now of a purchase on credit), supplier payments, cash withdrawals and transfers out of cash

Before the first closing, it starts from the shop's opening cash, counted at the start of the opening date. A record dated on or before the last closing does not change later expected cash, so task 9 must warn before back-dating into a closed day.

**Sales for a day** = total of all sales, paid or on credit. Repayments are money received, not new sales.

## Profit

Real profit needs the buying cost of what was sold, which the pilot does not record. Sales minus all expenses is misleading: stock bought this week is sold over many weeks.

**Decided 9 December 2026: the pilot shows an estimated profit.**

- The owner sets the shop's **margin** once: out of every 100 shillings of sales, how many are profit (a whole number from 1 to 90). It is part of the shop (`margin`, empty until set), so it syncs and the phone, the web and the server use the same number.
- **Estimated profit = sales × margin ÷ 100 − running expenses**, rounded to the shilling. Stock purchases are left out, because the margin already counts what the goods cost. Household use is left out too.
- Wherever it is shown, it is called an estimate (makadirio) and shows how it was worked out. Without a margin, the reports say where to set it.
- **Barcodes, from 10 December 2026** ([13-barcodes.md](13-barcodes.md)): a product may carry a `barcode` (4 to 64 letters and digits, one per active product in a shop). It only finds the product; no record or money rule changes.
- **Real profit, from 10 December 2026** ([11-stock-follow-ups.md](11-stock-follow-ups.md)): for sales that name a product with a cost, `total − cost × quantity` (the product's cost now). It is shown next to the estimate with how many sales it covers and how many were left out; the estimate still covers every sale.

## Mapping to the backend

| Phone         | Backend entity (blueprint)                |
| ------------- | ----------------------------------------- |
| `Sale`        | `Sale` (line items and products optional) |
| `Repayment`   | `CustomerPayment`                         |
| `Expense`     | `Expense` or `Purchase`, by `kind`        |
| `Transfer`    | `CashMovement`                            |
| `DayClosing`  | `CashSession`                             |
| `OpeningDebt` | New                                       |
| `Withdrawal`  | New                                       |
