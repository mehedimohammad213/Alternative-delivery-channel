# ADC Admin Panel — Quality Check

This folder holds the automatic quality check for the ADC Admin Panel.

The check opens the system, signs in, and tries the same work a bank user would do. After that, it looks at the result and writes a report: **pass** or **fail**.

## What it checks

The ADC Admin Panel is used by two people:

| Person | Job |
| --- | --- |
| Maker | Creates or changes a record |
| Checker | Reviews that record and approves or rejects it |

The Maker and the Checker must be two different people. A person cannot approve their own work.

The check looks at two parts of the system:

| Part | In simple words |
| --- | --- |
| Behind the screen | The system service and the stored records |
| On the screen | The pages a user sees in the browser |

## What is covered

- Sign in, forgot password, change password, and first login
- Configuration screens, such as service location, charges, limits, bank setup, and notifications
- Approval queues
- Disputes
- The login page and the Service Request page

## How to use this

The full, simple guide is in [`qa-playwright/README.md`](qa-playwright/README.md).

Someone needs to:

1. Start the ADC system
2. Put the login details in the settings file
3. Run the check
4. Read the report

Login details stay private. They are never saved in this project history.
