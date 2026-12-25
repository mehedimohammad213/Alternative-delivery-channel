# ADC quality check — simple guide

This is an automatic check for the ADC Admin Panel.

It signs in, tries the real work, and writes a report. You can see which checks **passed** and which **failed**.

## Who does what

| Person | Simple meaning |
| --- | --- |
| Maker | The person who creates or changes a record |
| Checker | The person who reviews that record |

Rules:

- Maker and Checker must be two different people
- A Maker cannot approve their own work
- One person can have only one live sign-in at a time

## What is checked

### Sign in and password

- Login and logout
- Forgot password
- Change password
- First-time login

### Setup screens

- Service location
- Service configuration
- Charge configuration
- Operating limit
- Product availability
- Card BIN setup
- Bank and wallet setup
- Service request type
- Event
- Notification
- Content and branding

### Approval and dispute

- Configuration approval queue
- Transaction approval queue
- Dispute list
- Create dispute

### Pages in the browser

- Login page
- Service Request page

A short daily check also confirms that the system is up, the Maker can sign in, and the Service Request list opens.

## Before the check can run

Ask the technical person to confirm these are ready:

1. The ADC system is started
2. The website is open in the browser
3. A Maker login and a Checker login are available
4. The test database is available, if you want the check to look at stored records too

Default addresses:

| Part | Address |
| --- | --- |
| System service | `http://localhost:8085/adc-admin` |
| Website | `http://localhost:3000` |

## Setup, once

A technical person does this the first time:

```powershell
cd D:\mehedi\ADC\qa-playwright
Copy-Item .env.example .env
npm install
npx playwright install chromium
```

Then they open the new `.env` file and fill in:

- website address
- system address
- Maker username and password
- Checker username and password
- database details, if stored records should be checked

`.env` is the private settings file. Keep it on this computer only.

## Start order

1. Start the database
2. Start the ADC system
3. Start the website
4. Run the check

## How to run

Open PowerShell in `D:\mehedi\ADC\qa-playwright`, then use one of these:

| What you want | Command |
| --- | --- |
| Quick daily check | `npm run test:smoke` |
| Check the system behind the screen | `npm run test:api` |
| Check the website pages | `npm run test:ui` |
| Check everything | `npm test` |
| Open the report | `npm run report` |

If the system, website, or login details are missing, the check does not fail blindly. It skips those tests and writes the reason.

## How to read the result

After the run:

- Green or **passed** means that step worked
- Red or **failed** means that step did not work
- **Skipped** means the check could not run, usually because the system was not started or a login was missing

You can open a full report with:

```powershell
npm run report
```

The report is also saved in the `playwright-report` folder.

## How a setup check works

Most setup screens follow the same path:

1. Maker creates a record
2. The record waits for review
3. Maker tries to approve it, and the system refuses
4. Checker approves or rejects it
5. The check looks at the stored record, if the database is connected

## Notes for the technical person

- Tool: Playwright with TypeScript
- Behind-the-screen tests: `tests/adc-api/`
- Website tests: `tests/adc-ui/`
- Shared helpers: `src/`
- Settings example: `.env.example`
- Never save `.env` in the project history
- Forgot-password and first-login live checks need the optional values in `.env`
- The shared Maker password is not changed by these tests
