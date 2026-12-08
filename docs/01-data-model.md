# Data model

**Status: draft.** The phone stores records in this shape, and the backend will use the same one.

## Rules

- Money is a whole number of shillings on the phone and a decimal in the backend. Never floating-point arithmetic.
- Every record has a UUID made on the device.
- `businessDate` is the shop's date (`Africa/Dar_es_Salaam`), not the UTC date. It cannot be empty or in the future.
- Records are never edited or deleted. A mistake is voided, and a corrected record points to it.
- Balances and totals are calculated from records, not stored. A day closing keeps a snapshot of what was expected at that moment.

## Fields on every record

| Field          | Meaning                                  |
| -------------- | ---------------------------------------- |
| `id`           | UUID                                     |
| `shopId`       | Shop that owns the record                |
| `businessDate` | `YYYY-MM-DD` in shop time                |
| `createdAt`    | Device timestamp                         |
| `voidedAt`     | Set when voided                          |
| `voidReason`   | Why                                      |
| `replacesId`   | The voided record this one corrects      |

The backend adds `receivedAt` and `recordedBy`.

## Records

`method` is `cash` or `mobile`.

| Record        | Own fields                                              | Notes                                                       |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| `Sale`        | `description`, `total`, `paidCash`, `paidMobile`, `customerId?` | Unpaid part is credit and then needs a customer      |
| `OpeningDebt` | `customerId`, `amount`                                  | Debt copied from the notebook. Not a new sale               |
| `Repayment`   | `customerId`, `amount`, `method`                        | Cannot exceed the customer's balance in the pilot           |
| `Expense`     | `description`, `amount`, `method`, `kind`               | `kind`: `running` or `stock`                                |
| `Withdrawal`  | `description`, `amount`, `type`, `method?`              | Household use. `type`: `money` (needs `method`) or `goods`  |
| `Transfer`    | `amount`, `from`, `to`                                  | Between cash and mobile money                               |
| `DayClosing`  | `expectedCash`, `countedCash`, `note?`                  | One per business date                                       |

`Shop` (name, location) and `Customer` (name, phone optional) are the only records that can be edited.

## Calculations

**Customer balance** = opening debts + unpaid parts of sales − repayments.

**Expected cash** = last counted cash, plus since then:

- cash received from sales and repayments
- transfers into cash
- minus cash expenses, cash withdrawals and transfers out of cash

The first closing starts from an opening amount the shopkeeper enters.

**Sales for a day** = total of all sales, paid or on credit. Repayments are money received, not new sales.

## Profit

Real profit needs the buying cost of what was sold, which the pilot does not record. Sales minus expenses is misleading, so the proposal is to show money in and money out, and to add profit when products have costs.

## Mapping to the backend

| Phone         | Backend entity (blueprint)               |
| ------------- | ---------------------------------------- |
| `Sale`        | `Sale` (line items and products optional) |
| `Repayment`   | `CustomerPayment`                        |
| `Expense`     | `Expense` or `Purchase`, by `kind`       |
| `Transfer`    | `CashMovement`                           |
| `DayClosing`  | `CashSession`                            |
| `OpeningDebt` | New                                      |
| `Withdrawal`  | New                                      |
