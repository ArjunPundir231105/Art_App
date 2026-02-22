import { useState, useEffect, useRef, useCallback } from 'react';
import { Column } from 'primereact/column';
import { OverlayPanel } from 'primereact/overlaypanel';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import type { DataTableSelectionMultipleChangeEvent } from 'primereact/datatable';
import type { Artwork, ApiResponse } from './types';
import './App.css';
import { DataTable } from 'primereact/datatable';
import type { DataTableStateEvent } from 'primereact/datatable';

const ROWS_PER_PAGE = 12;
const API_BASE = 'https://api.artic.edu/api/v1/artworks';
const FIELDS = 'id,title,place_of_origin,artist_display,inscriptions,date_start,date_end';

export default function App() {
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // We store only IDs of selected rows, NOT the full objects from other pages.
  // This avoids pre-fetching other pages.
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // For custom row selection overlay
  const overlayRef = useRef<OverlayPanel>(null);
  const [selectCountInput, setSelectCountInput] = useState('');

  const fetchPage = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}?page=${page}&limit=${ROWS_PER_PAGE}&fields=${FIELDS}`);
      const json: ApiResponse = await res.json();
      setArtworks(json.data);
      setTotalRecords(json.pagination.total);
    } catch (err) {
      console.error('Failed to fetch artworks:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPage(currentPage);
  }, [currentPage, fetchPage]);

  // Derive the PrimeReact selection array from selectedIds + current page data
  const selectedRows = artworks.filter(a => selectedIds.has(a.id));

  const handleSelectionChange = (e: DataTableSelectionMultipleChangeEvent<Artwork[]>) => {
    const newlySelected = e.value as Artwork[];
    const currentPageIds = new Set(artworks.map(a => a.id));

    // Remove all current-page IDs from the set, then add back the ones still selected
    const updated = new Set(selectedIds);
    currentPageIds.forEach(id => updated.delete(id));
    newlySelected.forEach(a => updated.add(a.id));
    setSelectedIds(updated);
  };

  // Custom row selection: select first N rows starting from page 1.
  // Strategy: we track a "bulk select count" — we do NOT fetch other pages.
  // Instead, we record the count and select accordingly on the current page,
  // marking rows across pages as selected by ID range logic.
  //
  // The correct approach per the assignment: select N rows from the CURRENT page
  // and store their IDs. If N > current page rows, we select all on this page
  // and record that we want to select from subsequent pages too — but we do NOT
  // pre-fetch those pages. We use a "pendingBulkSelect" counter strategy:
  // when the user navigates to next pages, we auto-select rows to fill the quota.
  const [pendingBulkRemaining, setPendingBulkRemaining] = useState(0);

  // When page changes, if there's a pending bulk selection, auto-select rows
  useEffect(() => {
    if (pendingBulkRemaining > 0 && artworks.length > 0) {
      const toSelectOnThisPage = artworks.slice(0, pendingBulkRemaining);
      const updated = new Set(selectedIds);
      toSelectOnThisPage.forEach(a => updated.add(a.id));
      setSelectedIds(updated);
      const remaining = pendingBulkRemaining - toSelectOnThisPage.length;
      setPendingBulkRemaining(remaining > 0 ? remaining : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artworks]); // Only runs when artworks change (i.e., page changes)

  const handleCustomSelect = () => {
    const count = parseInt(selectCountInput, 10);
    if (!count || count <= 0) {
      alert('Please enter a valid positive number');
      return;
    }

    // Select from current page first
    const toSelectNow = artworks.slice(0, count);
    const updated = new Set(selectedIds);
    // Clear all current-page selections first to start fresh
    artworks.forEach(a => updated.delete(a.id));
    toSelectNow.forEach(a => updated.add(a.id));
    setSelectedIds(updated);

    const remaining = count - toSelectNow.length;
    setPendingBulkRemaining(remaining > 0 ? remaining : 0);

    overlayRef.current?.hide();
    setSelectCountInput('');
  };

  // const handlePageChange = (e: { page: number }) => {
  //   setCurrentPage(e.page + 1); // PrimeReact uses 0-based pages
  // };
  const handlePageChange = (event: DataTableStateEvent) => {
  if (event.page !== undefined) {
    setCurrentPage(event.page + 1);
  }
};

  const selectedCount = selectedIds.size;

  const truncate = (text: string | null, len = 120) => {
    if (!text) return <span className="text-muted">—</span>;
    if (text.length <= len) return text;
    return text.substring(0, len) + '…';
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-content">
          <div className="header-title-block">
            <div className="header-eyebrow">Collection Explorer</div>
            <h1 className="header-title">Art Institute of Chicago</h1>
          </div>
          <div className="header-meta">
            <div className="selection-badge">
              <span className="selection-count">{selectedCount}</span>
              <span className="selection-label">selected</span>
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="table-toolbar">
          <div className="toolbar-left">
            <span className="page-indicator">Page {currentPage}</span>
          </div>
          <div className="toolbar-right">
            <Button
              icon="pi pi-list"
              label="Custom Select"
              className="p-button-outlined p-button-sm custom-select-btn"
              onClick={(e) => overlayRef.current?.toggle(e)}
            />
          </div>
        </div>

        <OverlayPanel ref={overlayRef} className="custom-overlay">
          <div className="overlay-content">
            <div className="overlay-title">Custom Row Selection</div>
            <p className="overlay-desc">
              Enter how many rows to select from the top. Rows on subsequent pages
              will be selected as you navigate to them.
            </p>
            <div className="overlay-input-row">
              <InputText
                type="number"
                value={selectCountInput}
                onChange={(e) => setSelectCountInput(e.target.value)}
                placeholder="e.g. 25"
                className="overlay-input"
                min="1"
                onKeyDown={(e) => e.key === 'Enter' && handleCustomSelect()}
              />
              <Button
                label="Select"
                className="p-button-sm overlay-submit-btn"
                onClick={handleCustomSelect}
              />
            </div>
          </div>
        </OverlayPanel>

        <div className="table-wrapper">
          <DataTable
            value={artworks}
            loading={loading}
            selection={selectedRows}
            onSelectionChange={handleSelectionChange}
            selectionMode="multiple"
            dataKey="id"
            lazy
            paginator
            rows={ROWS_PER_PAGE}
            totalRecords={totalRecords}
            first={(currentPage - 1) * ROWS_PER_PAGE}
            onPage={handlePageChange}
            scrollable
            scrollHeight="calc(100vh - 280px)"
            emptyMessage="No artworks found."
            className="art-table"
            rowClassName={(data: Artwork) =>
              selectedIds.has(data.id) ? 'selected-row' : ''
            }
          >
            <Column
              selectionMode="multiple"
              headerStyle={{ width: '3rem' }}
              frozen
            />
            <Column
              field="title"
              header="Title"
              style={{ minWidth: '220px', maxWidth: '300px' }}
              body={(row: Artwork) => (
                <div className="cell-title">{truncate(row.title, 80)}</div>
              )}
            />
            <Column
              field="place_of_origin"
              header="Origin"
              style={{ minWidth: '140px' }}
              body={(row: Artwork) => truncate(row.place_of_origin, 60)}
            />
            <Column
              field="artist_display"
              header="Artist"
              style={{ minWidth: '200px', maxWidth: '280px' }}
              body={(row: Artwork) => (
                <div className="cell-artist">{truncate(row.artist_display, 100)}</div>
              )}
            />
            <Column
              field="inscriptions"
              header="Inscriptions"
              style={{ minWidth: '200px', maxWidth: '280px' }}
              body={(row: Artwork) => (
                <div className="cell-muted">{truncate(row.inscriptions, 100)}</div>
              )}
            />
            <Column
              field="date_start"
              header="Date Start"
              style={{ minWidth: '100px' }}
              body={(row: Artwork) =>
                row.date_start != null ? row.date_start : <span className="text-muted">—</span>
              }
            />
            <Column
              field="date_end"
              header="Date End"
              style={{ minWidth: '100px' }}
              body={(row: Artwork) =>
                row.date_end != null ? row.date_end : <span className="text-muted">—</span>
              }
            />
          </DataTable>
        </div>

        {pendingBulkRemaining > 0 && (
          <div className="pending-notice">
            <i className="pi pi-info-circle" />
            {pendingBulkRemaining} more rows will be selected as you navigate to next pages.
          </div>
        )}
      </main>
    </div>
  );
}
