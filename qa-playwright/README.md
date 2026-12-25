# ADC Playwright automation

One Playwright project for ADC Admin Panel.

- **adc-api**: backend API + database
- **adc-ui**: frontend + database

Reports: terminal list, HTML (`playwright-report/`), JUnit (`test-results/junit.xml`).

## Setup

```powershell
cd D:\mehedi\ADC\qa-playwright
Copy-Item .env.example .env
npm install
npx playwright install chromium
```

Fill `.env` with the API URL, UI URL, Maker/Checker users, and database.

Start ADC first:

- Backend: `http://localhost:8085/adc-admin` (or `8091` for the Docker e2e stack)
- Frontend: `http://localhost:3000` with `NEXT_PUBLIC_USE_MOCK=false`

## Run

```powershell
npm run test:smoke
npm run test:api
npm run test:ui
npm test
npm run report
```

If the API, UI, or credentials are missing, tests are skipped with a clear reason.

## What is covered first

API + database for the suitable stories:

- Authentication: 137496, 137497, 137498, 139478
- Configuration masters: 113492, 105138, 108580, 108772, 126813, 130743, 130744, 139720, 139723, 110254, 114866
- Queues and disputes: 143488, 145535, 110188, 146481, 146482

UI still covers login and Service Request create.

Live forgot-password OTP and first-login password change need the optional `.env` values. Password-changing success paths are not run against the shared Maker user.
