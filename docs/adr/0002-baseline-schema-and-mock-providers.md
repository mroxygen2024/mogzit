# ADR 0002: Baseline schema and mock providers

Status: proposed (29 December 2026)

- The whole SRS section 4 schema is created up front so parallel work does not produce
  conflicting migrations. Owners refine it with new migrations.
- The SRS gives no column types or enum values for several status, category and type fields;
  they are plain strings until the owning module decides them.
- External providers sit behind ports in `apps/api/src/adapters`. Only mocks exist; startup
  rejects mocks in production, so there is no deployable production configuration yet.
