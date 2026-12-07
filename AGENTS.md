# AGENTS.md

## Project Title

Design and Implementation of an AI-Assisted Tool for Analyzing Website Terms and Privacy Policies to Identify Potential Privacy and Security Risks.

---

## Project Overview

We are building a browser extension-first product that helps users understand website Terms and Conditions and Privacy Policies.

The primary user experience is:

1. A user visits a website.
2. The user opens our browser extension.
3. The extension helps locate and retrieve the website's Terms and Conditions and Privacy Policy.
4. The extension extracts or collects the relevant policy content.
5. The content is sent to our FastAPI backend for analysis.
6. The backend performs clause identification/classification, potential risk identification, RAG-supported contextual analysis and AI-assisted explanations.
7. The extension presents simplified summaries, important obligations, benefits, potential privacy/security concerns and evidence linked to original policy clauses.

The system should:

- Help locate and retrieve policy documents from visited websites through browser extension capabilities.
- Extract and preprocess document text.
- Generate simplified summaries.
- Identify and classify important clauses.
- Highlight potentially concerning privacy and security provisions.
- Explain findings in plain language.
- Present original clauses as evidence for generated explanations.
- Help users understand their rights, obligations, benefits and potential risks.

---

## Technological Direction

**Browser extension (primary interface):**
- React and TypeScript.
- Extension popup and/or other appropriate extension interface.
- Browser-specific capabilities for detecting websites and locating policy documents.
- Content scripts and background/service-worker responsibilities where necessary.
- Secure communication with the backend.
- Clear presentation of analysis results and source evidence.

> **Note:** A specific browser, manifest version, extension framework or build tool is not yet decided. These are decisions to settle during architecture design. Do not assume a standalone web dashboard is part of the MVP.

**Backend:**
- Python
- FastAPI
- Uvicorn
- Pydantic
- SQLAlchemy 2.0
- Alembic

**Database:**
- PostgreSQL
- pgvector

**AI architecture:**
- Hybrid intelligent analyzer.
- Retrieval-Augmented Generation (RAG).
- NLP-based clause classification.
- AI-assisted risk identification.
- Explainable AI.
- PyMuPDF for PDF text extraction.
- Findings must be grounded in original policy text.
- Clearly distinguish extracted facts from AI interpretations.
- Never claim that policy wording independently proves actual company practices or legal violations.

> **Note:** The application AI provider and embedding model are not yet finalized. Do not assume that the NVIDIA NIM coding assistant configuration determines the application's AI provider.

---

## Engineering Principles

1. Use a modular, maintainable architecture.
2. Separate frontend, backend, database and AI processing responsibilities.
3. Prefer SQLAlchemy models for database modelling.
4. Keep API routes, business logic and data access separate.
5. Use environment variables for secrets and configuration.
6. Never hardcode API keys or credentials.
7. Validate and sanitize user inputs.
8. Handle errors explicitly.
9. Write testable code and add tests as features are implemented.
10. Avoid unnecessary dependencies and abstractions.

---

## AI Safety and Reliability

- All findings must be grounded in the submitted policy document.
- Preserve original clause references wherever possible.
- Do not invent policy provisions.
- Distinguish documented facts from AI-generated interpretations.
- Do not declare an organization illegal, dishonest or non-compliant based solely on its policy.
- Do not present the system as a replacement for legal advice.
- Clearly communicate uncertainty when evidence is insufficient.

---

## Working Instructions

Act as the implementation engineer.

### Before substantial implementation:

1. Inspect the existing project.
2. Explain the proposed approach.
3. Identify files that need to be created or modified.
4. Wait for approval before major architectural changes.

### Build incrementally:

Build one logical component at a time.

### Do not:

- Generate the entire application in one operation.
- Install dependencies without explaining why.
- Introduce unnecessary frameworks.
- Modify unrelated files.
- Claim tests passed without actually running them.

### After each implementation stage:

- Explain what was implemented.
- Identify the files changed.
- Explain how to run and test the changes.
- Report any outstanding issues.

---

## Current Scope (This Session)

Create only `AGENTS.md`. Do not create application source code, install dependencies, or initialize the frontend or backend.
