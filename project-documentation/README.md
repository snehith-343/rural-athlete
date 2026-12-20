# RuralAthlete — Project Documentation

This folder contains the technical blueprint, user flowcharts, database schema documentation, and page navigation map for the **RuralAthlete** web application as currently implemented.

---

## Documents in This Folder

| Document | Contents |
|---|---|
| [`user-flowchart.md`](./user-flowchart.md) | End-to-end user journeys: opening stage, registration, login (including the button-dodge interaction), session protection, athlete/scout/admin paths, assessments, certificate uploads, logout, and error recovery |
| [`system-blueprint.md`](./system-blueprint.md) | High-level system architecture: frontend pages, CSS/media assets, JS modules, Supabase Auth & PostgREST/Storage data flow, session lifecycle, RLS authorization model, and external dependencies |
| [`database-blueprint.md`](./database-blueprint.md) | Verified Postgres tables, columns, primary/foreign keys, `auth.users` ↔ `profiles` relationship, RLS policies from `schema.sql`, and unverified/missing schema items |
| [`page-navigation.md`](./page-navigation.md) | Complete navigation map across all 11 HTML pages, including `<a href>` links, drawer menus, JavaScript redirects, and unlinked or intercepted routes |

---

## How to View the Mermaid Diagrams

All diagrams in these Markdown files are written using standard **Mermaid** fenced code blocks (` ```mermaid ... ``` `) so you can read and edit them directly as plain text.

### Option 1: In GitHub
1. Push the `project-documentation/` folder to your GitHub repository.
2. Open any `.md` file on GitHub — GitHub natively renders `mermaid` code blocks into interactive diagrams with zoom and pan controls.

### Option 2: In VS Code
VS Code does not render Mermaid blocks in the built-in Markdown preview out of the box without an extension:
1. Open the Extensions view (`Ctrl+Shift+X`).
2. Install **Markdown Preview Mermaid Support** (`bierner.markdown-mermaid`).
3. Open any `.md` file in `project-documentation/` and press `Ctrl+Shift+V` (Open Preview) or `Ctrl+K V` (Open Preview to the Side).

### Option 3: Online Live Editor
- Copy any `mermaid` code block into [mermaid.live](https://mermaid.live/) to inspect, edit, or export to SVG/PNG.

---

## Verified vs. Planned Functionality Convention

Throughout these documents:
- **Verified (Implemented)** refers strictly to behaviour observed in the HTML, CSS, JavaScript, and `schema.sql` files in the workspace.
- **Partial / Placeholder / Unverified** marks UI elements or database assumptions present in code whose backend integration, SQL trigger, Storage bucket, or RLS policy is incomplete or cannot be verified from local files alone.
