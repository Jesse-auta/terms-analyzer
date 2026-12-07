---
name: react-frontend
description: Use when designing or implementing the React and TypeScript browser extension frontend, components, pages, forms, API integration, state management, responsive CSS, accessibility, or frontend tests for this project.
---

# react-frontend

Use this skill when designing or implementing the React and TypeScript browser extension frontend for the Terms and Privacy Policy Analysis Tool.

## Primary Guidance

Follow the project's `AGENTS.md` as the primary project guidance.

## Product Direction

This is a browser extension-first product. Do not assume a standalone web dashboard is part of the MVP.

## Approved Stack

- React
- TypeScript
- CSS

## Instructions

- Build React and TypeScript extension interfaces (popup and other appropriate extension UI).
- Account for browser extension architecture and lifecycle.
- Implement popup and other extension UI components where appropriate.
- Handle content scripts and background/service-worker communication.
- Manage message passing and extension permissions.
- Keep API communication separate from presentation components where practical.
- Communicate securely with the FastAPI backend.
- Use clear TypeScript types and avoid unnecessary use of `any`.
- Include appropriate loading, empty, success, and error states.
- Present analysis results and source evidence clearly.
- Apply responsive design and accessibility practices.
- Avoid unsafe HTML rendering and unnecessary dependencies.
- Do not introduce a new architecture, change the stack, or make major design decisions without discussing them first.
- A specific browser, manifest version, extension framework or build tool is not yet decided. Identify these as decisions to settle during architecture design.
- Explain important implementation decisions briefly.