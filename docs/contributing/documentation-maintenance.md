# Contribution documentation maintenance and release review

## Source model

The focused Markdown chapters are maintained source. scripts/documentation/build_documentation.py assembles the complete official Markdown and creates the editable DOCX from that assembled text. The assembled Markdown is the authoritative source for both exported formats and contains the full technical appendices. Do not edit generated exports or the assembled report independently of their chapter sources. Its source manifest records inclusion order so an omitted chapter cannot silently become an executive summary export.

The baseline snapshot inventories reference the inspected commit. Regenerate them when implementation changes and record a new version/date/baseline. Preserve dated historical reviews as evidence; add a correction or successor record rather than rewriting their results.

## Change impact map

| Change | Documentation to review |
| --- | --- |
| Route, payload, status or middleware | API inventory, OpenAPI, auth/WebSocket reference, use cases and tests |
| SQL migration or ownership rule | Catalog snapshot, schema dictionary, constraints/indexes, ERDs, lifecycle and recovery |
| Provider or AI pipeline | Module card, workflow diagrams, configuration names, external ownership, evaluation limits |
| Role or signup | Product role matrix, user guides in English/Arabic, frontend routing and security |
| Deployment or backup | Environment reference, deployment/runbooks, controller sequence and operational evidence |
| Security control | Threat matrix, implementation/test links, limits and required manual checks |
| Test or reported outcome | Test inventory, execution date, validation report and result evidence mapping |

## Pull request review checklist

- Identify source baseline, document version and preparation date.
- Check every capability against executable code and distinguish static from runtime verification.
- Include all new routes, migration files and ownership rules; inspect dynamic registrations.
- Keep proposed evaluation and roadmap items separate from measured outcomes.
- Check internal links, diagram rendering, OpenAPI structure and chapter assembly.
- Render the full DOCX and PDF and inspect every page, including table continuation and Arabic text.
- Confirm exported text includes every chapter and appendix; record file hashes and page count.
- Exclude secrets, student records and private host details from documents and samples.
- Keep generated DOCX/PDF and QA files untracked; commit Markdown, diagram source, validation scripts and source manifest only.
- Do not alter deployment gates as part of documentation validation.

## Workflow and release process

Use a focused branch and documentation-only commits. Review changes against main with git diff --stat and an allowlist. Push the branch and open a draft documentation pull request when repository permissions permit. A documentation PR must not be merged or deployed by this task. Regenerating a PDF is a local artifact operation and does not approve a platform release.

Use existing ESLint and test conventions when documenting code. This task adds no production formatting/refactoring policy. New ADRs should state context, decision, consequences, status and evidence. Reconstructed decisions must remain explicitly labeled so inferred rationale is not presented as team approval.

## Export instructions

Use the bundled Python environment with python-docx and the supplied builder. On this Windows environment, Microsoft Word updates the table of contents and exports the complete DOCX to PDF; the canonical LibreOffice renderer was also checked for availability. Render final PDF pages with Poppler for visual review. Keep exact filenames in output/documentation and retain validation results separately. Tooling changes must remain isolated from runtime/deployment configuration.

Evidence: [package.json](../../package.json), [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [scripts/configure-branch-protection.ps1](../../scripts/configure-branch-protection.ps1).

[Documentation index](../README.md)
