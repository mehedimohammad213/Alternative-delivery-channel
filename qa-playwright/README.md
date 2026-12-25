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

- Login, identity, refresh, 401
- Service Request Configuration Maker-Checker flow
- Database proof on `stp_service_request_type` and `wf_approval_request`
- UI login and Service Request create
