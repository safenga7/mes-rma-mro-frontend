# MES Frontend Platform
![MES Dashboard](./screenshot.png)

Production-style frontend built with Next.js and TypeScript.  
Simulates manufacturing workflows, quality testing, and real-time KPI dashboards.

## Key Features
- KPI dashboards (FPY, OEE, WIP) with live refresh
- MES station flow: serial input → loading → test stages → PASS/FAIL
- Traceability view (latest status per unit)
- CSV export for results
- Local persistence (LocalStorage) to avoid losing data on refresh
- Dark/Light mode with accessible contrast
- Smooth micro-animations (Framer Motion)
- End-to-end tests for critical flows (Playwright)

## Tech Stack
Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Playwright

## Getting Started
1. Install dependencies:
   npm install
2. Run the app:
   npm run dev

## Notes
This project is built to demonstrate production UI patterns: modular architecture, reliable UI states, and tested flows.
