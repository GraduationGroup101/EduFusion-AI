# Documentation build and verification

The versioned chapter list is manifest.json. build_documentation.py assembles all listed chapter bodies into docs/official/EDUFUSION_PROJECT_DOCUMENTATION.md and exports the full editable Word document. It does not summarize chapters. Use --markdown-only to rebuild only the authoritative export source.

## Runtime requirements

Use the Codex bundled Python and Node runtimes returned by load_workspace_dependencies for document work. Python needs python-docx, Pillow, pypdf and pdf2image; Node rasterization needs the bundled sharp package. Microsoft Word 16 supplied the Windows DOCX/PDF pagination in this task. Poppler renders every final page for visual QA. The bundled LibreOffice executable was unavailable; no desktop LibreOffice fallback was used.

## Build sequence

1. Run render_diagrams.cjs with the absolute repository root to regenerate SVG and Mermaid sources from docs/diagrams/diagrams.json.
2. Run rasterize_diagrams.cjs with three arguments: the absolute bundled sharp package directory, repository root and an existing ignored PNG output directory. This creates the images used by the Word builder.
3. Run build_documentation.py --images ABSOLUTE_PNG_DIRECTORY --output-dir ABSOLUTE_EXPORT_DIRECTORY. Use a fresh task-local export directory when an existing file is open in Word or a preview.
4. On Windows, run export_word.ps1 -DocumentPath ABSOLUTE_DOCX_PATH -PdfPath ABSOLUTE_PDF_PATH. It updates fields/contents, saves the editable DOCX and exports a PDF with heading bookmarks. Close the operation's document before copying both final files into output/documentation.
5. Run validate_documentation.py, optionally passing a task-local directory containing openapi-spec-validator. Without that package, the script honestly reports only JSON/route checks for OpenAPI. This run used version 0.9.0 in an ignored QA directory.
6. Run validate_exports.py with absolute repository root, export directory and existing QA directory. It checks every chapter heading, all HTTP method/path entries, every schema table and all five literature cases in both DOCX XML and extracted PDF text. This does not replace visual review.
7. Render every PDF page with bundled Poppler and inspect the pages for overflow, tables, Arabic text, figures, page numbering and navigation. Record current hashes, page count and any limitations.

## Inventory refresh

catalog_schema.cjs accepts the repository whose backend dependencies supply PGlite, the source repository root and an output JSON path. It runs only fresh in-memory SQL replays and does not use environment database credentials. The output records columns, constraints and indexes for both domains. Refresh the schema dictionary and ER diagrams after comparing the catalog with SQL and access-layer changes; NOT NULL is represented by required in column tables.

Route inventory changes require inspection of router-wide middleware, parameterized paths and computed registrations; the validator compares the source-linked inventory with OpenAPI. The four computed chatbot shared-document methods, visual cancel/retry and PDF templates, and the constrained visual static-file regex family are explicitly represented. A matching inventory cannot prove every payload branch was modeled.

The literature review is purposive. Recheck primary references and preserve study design, outcome denominator, comparator and version whenever updating it. Do not convert external study outcomes into EduFusion results.

## Version control

Commit Markdown, JSON snapshots, SVG/Mermaid sources and documentation scripts. Keep output/documentation, DOCX/PDF exports, model downloads, source attachments, temporary validators and render images out of the documentation commit. Do not modify application behavior or deployment gates to build documentation.
