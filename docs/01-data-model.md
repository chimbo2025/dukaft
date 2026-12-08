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

| `type`        | Own fields                                                      | Notes                                                      |
| ------------- | --------------------------------------------------------------- | ---------------------------------------------------------- |
| `sale`        | `description`, `total`, `paidCash`, `paidMobile`, `customerId?` | Unpaid part is credit and then needs a customer            |
| `openingDebt` | `customerId`, `amount`                                          | Debt copied from the notebook. Not a new sale              |
| `repayment`   | `customerId`, `amount`, `method`                                | Cannot exceed the customer's balance in the pilot          |
| `expense`     | `description`, `amount`, `method`, `category`                   | `category`: `running` or `stock`                           |
| `withdrawal`  | `description`, `amount`, `form`, `method?`                      | Household use. `form`: `money` (needs `method`) or `goods` |
| `transfer`    | `amount`, `from`, `to`                                          | Between cash and mobile money                              |
| `dayClosing`  | `expectedCash`, `countedCash`, `note?`                          | One active closing per business date                       |

`Shop` (name, location, opening cash and its date) and `Customer` (name, phone optional) are the only records that can be edited. A sample shop for trying the app (three weeks of sales, credit, repayments and day closings for nine customers) has `demo: true`; the app shows a banner and offers to clear it, and it is never mixed with a real shop.

Checks before saving are in `src/domain/validation.ts`; they return every problem at once as error codes.

## Calculations

**Customer balance** = opening debts + unpaid parts of sales − repayments.

**Expected cash** = last counted cash, plus since then:

- cash received from sales and repayments
- transfers into cash
- minus cash expenses, cash withdrawals and transfers out of cash

Before the first closing, it starts from the shop's opening cash, counted at the start of the opening date. A record dated on or before the last closing does not change later expected cash, so task 9 must warn before back-dating into a closed day.

**Sales for a day** = total of all sales, paid or on credit. Repayments are money received, not new sales.

## Profit

Real profit needs the buying cost of what was sold, which the pilot does not record. Sales minus expenses is misleading, so the proposal is to show money in and money out, and to add profit when products have costs.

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
