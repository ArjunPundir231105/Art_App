# Art Institute of Chicago — Collection Explorer

A React + TypeScript + Vite application featuring a data table for artworks from the Art Institute of Chicago API with server-side pagination and persistent row selection.

## Tech Stack
- **Vite** + **React 18** + **TypeScript**
- **PrimeReact** DataTable for the table component
- **Google Fonts** (Playfair Display + DM Sans)

## Features

### ✅ Data Table
Displays artworks from `https://api.artic.edu/api/v1/artworks` with fields:
- Title, Place of Origin, Artist Display, Inscriptions, Date Start, Date End

### ✅ Server-Side Pagination
- Fetches data page-by-page from the API
- Never stores all records at once

### ✅ Row Selection with Persistence
- Checkbox selection per row
- Select/deselect all on current page
- **Selections persist when navigating between pages**
- Only stores row **IDs** (not full objects) — no pre-fetching other pages

### ✅ Custom Row Selection (Overlay Panel)
- Click "Custom Select" button to open the overlay
- Enter a number N to select the first N rows
- If N exceeds current page, remaining rows auto-select as you navigate to subsequent pages
- **No API calls to pre-fetch other pages** — uses a pending counter strategy

## Setup

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Architecture: Selection Strategy

The key design decision is how to handle persistent selections **without** pre-fetching pages:

1. `selectedIds: Set<number>` — stores only IDs of selected artworks
2. On page change, derive `selectedRows` by filtering current page data against `selectedIds`
3. On selection change, update `selectedIds` by removing current-page IDs then adding back the newly selected ones
4. **Custom bulk selection**: Uses a `pendingBulkRemaining` counter. When N rows are requested and current page has fewer than N, the remainder is stored as a count. When the user navigates to the next page, rows auto-select to fill the quota — **no API calls made**.
