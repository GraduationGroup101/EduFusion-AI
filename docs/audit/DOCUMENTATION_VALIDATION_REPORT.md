# Documentation validation report

Prepared 29 October 2026 against source baseline 14d0063ec6696f6f83d692abda06131ffc3abf28. This record separates source inventories, executed offline checks, document rendering and remaining runtime gaps.

## Executed engineering checks

- npm run check passed with exit code 0 in the isolated documentation worktree at the refreshed baseline. This includes lint, 387 backend tests, 244 frontend tests in 28 files and the production build.
- Lecture Study Python unittest: 15 passed.
- Staging controller Python unittest: 57 ran, 55 passed and two Linux-only tests skipped on Windows.
- All 21 main and four learning migrations replayed in isolated PGlite; 27 main and nine learning tables catalogued. Runner-created migration ledgers are documented separately.
- OpenAPI 3.1 validated with openapi-spec-validator 0.9.0 installed into a task-local ignored QA directory. JSON syntax and all 121 HTTP registrations were checked, including dynamically registered shared-document methods.

## Document structure and accuracy

The official document assembles all 36 chapters from scripts/documentation/manifest.json. It includes the complete schema, migration, endpoint, configuration, test, discrepancy and traceability appendices. A dedicated literature review covers all five supplied university cases with original-source verification and separate external, implementation and proposed-evaluation evidence. New documents are linked from the index; historical reviews are preserved. The latest structural check passed for 42 primary files, 711 local links, 121 operations and 36 SQL-owned tables. All 17 Mermaid sources passed the Mermaid 11.12.1 parser.

Generated source snapshots are not live infrastructure inventories. The fresh schema catalog includes every column, primary/unique/check/foreign-key constraint and additional index. NOT NULL is represented by required in column tables rather than repeated in constraint lists. No cross-database foreign key is drawn. External API response JSON remains intentionally unconstrained in OpenAPI where no full stable contract is verified; request schemas are explicit for selected supported operations. This is a known contract-depth limitation rather than invented schema precision.

## Export validation

Editable Word and PDF exports are generated from the entire official Markdown. Microsoft Word updates the table of contents and exports the PDF with heading bookmarks. Both use the approved repository branding, styled headings, repeating table headers, page numbers, headers/footers and 17 technical figures. The cover adds the approved mark and wordmark, for 19 embedded images in total. The final report has 101 pages and 72 tables; the PDF has 70 bookmark groups and 960 link annotations. Hashes are recorded in the local EXPORT_VALIDATION.json. Machine checks found all 36 chapters, 121 operations, 36 schema tables and five literature cases in both exports, with no missing entries or empty PDF pages. All 3,106 source text units were accounted for in both exports. The full-source text accounting is recorded in the local TEXT_COMPLETENESS.json; PDF text checks remove repeating headers/footers and retain Arabic ordering as a separate visual check.

The canonical LibreOffice renderer was invoked with the bundled runtime search path and reported that soffice.exe is unavailable. Native Microsoft Word 16 successfully provides DOCX pagination and PDF conversion instead. Poppler renders every PDF page for review. Export page counts, hashes and machine completeness results are retained in the local ignored QA directory and final export manifest.

All pages are screened visually through contact sheets, with detailed inspection of the cover, diagrams, Arabic text, dense tables, literature and references. Layout revisions removed an inherited title rule, improved diagram edge routing and legends, widened API tables and exposed filenames in standalone inventories. A byte-level/content check alone is not described as visual verification.

## Scientific and privacy review

The source brief was treated as research material. All five cases were checked against publisher/institution/author sources where accessible. The review preserves subgroup denominators, study designs, retrospective registration, comparator limitations, cost exclusions and the difference between model agreement and expert validity. Published outcomes are not EduFusion measurements. No research performance metrics, novel-model claims or approved roadmap were invented.

No secrets, private environment values, student records or production host inventory were copied into generated documents. Application behavior, schema files, credentials, provider/model configuration and deployment gates remain unchanged. Only documentation, documentation scripts and the documentation-output ignore rule are in scope.

## Remaining limitations

Real provider generation, browser microphone/permissions, live session configuration, effective database grants, installed staging/production state, backup restore readiness and formal WCAG or security compliance were not verified. Production-only dependency audits passed with zero findings for both backend and frontend. Installation-time audit also reported six frontend development-tool vulnerabilities (three moderate, three high); no dependency fixes were made in this documentation task. Linux-only controller cases require Linux execution. The selected literature review is purposive, not systematic, and cannot establish global novelty or effect-size portability. Complete external response DTOs and provider-side retention/model cards remain gaps.

[Documentation index](../README.md)
