# DINEFLOW Role & Permission Matrix

| Module / action | Admin | Restaurant Owner | Chef | Waiter | Customer |
|---|---|---|---|---|---|
| Approve/suspend restaurant owners | Yes | No | No | No | No |
| Approve/suspend customers | Yes | No | No | No | No |
| Approve/suspend restaurants | Yes | No | No | No | No |
| Platform master categories | Manage | View / restaurant categories | No | No | View |
| Restaurant menu | No | Manage own | No | No | Browse approved restaurants |
| Tables | No | Manage own | No | View own restaurant | View available tables |
| Reservations | No | Manage own | No | Manage service status | Create / view / cancel own |
| Orders | Global totals only | Manage own | Kitchen status | Service status | Create / track own |
| Inventory | No | Manage own | No | No | No |
| Billing / invoices | No | Manage own | No | No | View / print own invoices |
| Payments | Platform logs | Own restaurant | No | No | Pay / view own payment records |
| Staff accounts | View platform users | Create own Chef / Waiter | No | No | No |
| Global reports | Yes | No | No | No | No |
| Restaurant sales overview | Global | Own restaurant | No | No | No |

## Account lifecycle
- Admin is provisioned using the secure seed script; Admin cannot self-register publicly.
- Restaurant Owner self-registers and remains pending until Admin approval.
- Customer self-registers and remains pending until Admin approval.
- Approved Restaurant Owners create Chef and Waiter accounts for their own restaurant.
- All account permissions are checked by the backend, not just hidden in the frontend.
