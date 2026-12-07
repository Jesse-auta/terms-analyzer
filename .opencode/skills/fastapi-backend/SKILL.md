---
name: fastapi-backend
description: Use when designing or implementing Python FastAPI backend code, API routes, Pydantic schemas, SQLAlchemy models, Alembic migrations, database operations, backend services, validation, or backend tests for this project.
---

# fastapi-backend

Use this skill when designing or implementing Python FastAPI backend code for the Terms and Privacy Policy Analysis Tool.

## Primary Guidance

Follow the project's `AGENTS.md` as the primary project guidance.

## Product Direction

The backend serves the browser extension-first product. It is responsible for document processing, analysis pipelines, retrieval, classification, AI explanations and structured API responses.

## Approved Stack

- Python
- FastAPI
- Uvicorn
- Pydantic
- SQLAlchemy 2.0
- Alembic
- PostgreSQL
- pgvector

## Instructions

- Keep API routes, schemas, models, services, and database concerns logically separated.
- Use FastAPI dependency injection appropriately.
- Apply input validation, secure error handling, and appropriate authentication/authorization where required.
- Write maintainable, testable code.
- Avoid unnecessary dependencies and premature complexity.
- Do not introduce a new architecture, change the stack, or make major design decisions without discussing them first.
- Explain important implementation decisions briefly.