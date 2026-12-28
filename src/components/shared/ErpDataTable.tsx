"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent, ReactNode } from "react";
import { DataTable } from "primereact/datatable";
import type {
  DataTableFilterEvent,
  DataTableFilterMeta,
  DataTableFilterMetaData,
  DataTablePageEvent,
  DataTableRowClickEvent,
  DataTableSortEvent,
  DataTableValue,
} from "primereact/datatable";
import { Column } from "primereact/column";
import type { ColumnProps } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { Skeleton } from "primereact/skeleton";
import { FilterMatchMode } from "primereact/api";

export interface ErpColumnDef<T extends DataTableValue> {
  field: keyof T & string;
  header: string;
  sortable?: boolean;
  filter?: boolean;
  filterPlaceholder?: string;
  filterMatchMode?: DataTableFilterMetaData["matchMode"];
  filterElement?: ColumnProps["filterElement"];
  align?: "left" | "center" | "right";
  width?: string;
  body?: (rowData: T) => ReactNode;
  exportable?: boolean;
  className?: string;
}

export interface ErpDataTableProps<T extends DataTableValue> {
  data: T[];
  columns: ErpColumnDef<T>[];
  dataKey: keyof T & string;
  loading?: boolean;
  globalFilterFields?: (keyof T & string)[];
  searchPlaceholder?: string;
  emptyMessage?: string;
  exportFilename?: string;
  enableExport?: boolean;
  enableColumnFilter?: boolean;
  rowsPerPage?: number;
  rowsPerPageOptions?: number[];
  onRowClick?: (rowData: T) => void;
  headerActions?: ReactNode;
  rowActions?: (rowData: T) => ReactNode;
  rowActionsHeader?: string;
  // Server-side (lazy) props
  lazy?: boolean;
  totalRecords?: number;
  first?: number;
  onPage?: (event: { page: number; rows: number; first: number }) => void;
  sortField?: string;
  sortOrder?: 1 | -1 | 0 | null;
  onSort?: (event: { sortField: string; sortOrder: 1 | -1 | 0 | null }) => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  filterBar?: ReactNode;
  onClearFilters?: () => void;
  hasExternalFilters?: boolean;
}

function createInitialFilters<T extends DataTableValue>(
  columns: ErpColumnDef<T>[],
): DataTableFilterMeta {
  const filters: DataTableFilterMeta = {
    global: { value: null, matchMode: FilterMatchMode.CONTAINS },
  };

  for (const col of columns) {
    if (col.filter !== false) {
      filters[col.field] = {
        value: null,
        matchMode: col.filterMatchMode ?? FilterMatchMode.CONTAINS,
      };
    }
  }

  return filters;
}

function isFilterMetaData(
  entry: DataTableFilterMeta[string] | undefined,
): entry is DataTableFilterMetaData {
  return Boolean(entry && "value" in entry && "matchMode" in entry);
}

export function ErpDataTable<T extends DataTableValue>({
  data,
  columns,
  dataKey,
  loading = false,
  globalFilterFields,
  searchPlaceholder = "Tabloda ara...",
  emptyMessage = "Kayıt bulunamadı",
  exportFilename = "erp-tablo-verileri",
  enableExport = true,
  enableColumnFilter = true,
  rowsPerPage = 10,
  rowsPerPageOptions = [10, 20, 50, 100],
  onRowClick,
  headerActions,
  rowActions,
  rowActionsHeader = "İşlemler",
  lazy = false,
  totalRecords,
  first,
  onPage,
  sortField,
  sortOrder,
  onSort,
  searchValue,
  onSearchChange,
  filterBar,
  onClearFilters,
  hasExternalFilters = false,
}: ErpDataTableProps<T>) {
  const tableRef = useRef<DataTable<T[]> | null>(null);
  const [internalSearch, setInternalSearch] = useState<string>("");
  const [filters, setFilters] = useState<DataTableFilterMeta>(() =>
    createInitialFilters(columns),
  );
  const [clientFirst, setClientFirst] = useState<number>(0);
  const [clientRows, setClientRows] = useState<number>(rowsPerPage);

  const isControlledSearch = onSearchChange !== undefined;
  const activeSearchValue = isControlledSearch
    ? (searchValue ?? "")
    : internalSearch;
  const showColumnFilters = !lazy && enableColumnFilter;

  const effectiveClientFirst =
    data.length === 0
      ? 0
      : clientFirst >= data.length
        ? Math.max(0, Math.floor((data.length - 1) / clientRows) * clientRows)
        : clientFirst;

  const resolvedFirst = lazy ? (first ?? 0) : effectiveClientFirst;
  const resolvedRows = lazy ? rowsPerPage : clientRows;

  const resolvedGlobalFields = useMemo<string[]>(() => {
    if (globalFilterFields && globalFilterFields.length > 0) {
      return globalFilterFields;
    }
    return columns.map((col) => col.field);
  }, [columns, globalFilterFields]);

  const hasActiveFilters = useMemo<boolean>(() => {
    if (hasExternalFilters) return true;
    if (activeSearchValue.trim().length > 0) return true;
    if (!lazy) {
      return Object.entries(filters).some(([key, meta]) => {
        if (key === "global") return false;
        if (isFilterMetaData(meta)) {
          return (
            meta.value !== null && meta.value !== undefined && meta.value !== ""
          );
        }
        return false;
      });
    }
    return false;
  }, [activeSearchValue, filters, hasExternalFilters, lazy]);

  const handleGlobalFilterChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (isControlledSearch) {
      onSearchChange(value);
      return;
    }
    setInternalSearch(value);
    setClientFirst(0);
    setFilters((prev) => ({
      ...prev,
      global: {
        value: value.length > 0 ? value : null,
        matchMode: FilterMatchMode.CONTAINS,
      },
    }));
  };

  const handleClearSearch = () => {
    if (isControlledSearch) {
      onSearchChange("");
      return;
    }
    setInternalSearch("");
    setClientFirst(0);
    setFilters((prev) => ({
      ...prev,
      global: { value: null, matchMode: FilterMatchMode.CONTAINS },
    }));
  };

  const handleClearFilters = () => {
    if (isControlledSearch) {
      onSearchChange("");
    } else {
      setInternalSearch("");
      setClientFirst(0);
      setFilters(createInitialFilters(columns));
    }
    onClearFilters?.();
  };

  const handleFilterEvent = (event: DataTableFilterEvent) => {
    if (!lazy) setClientFirst(0);
    setFilters(event.filters);
  };

  const handlePageEvent = (event: DataTablePageEvent) => {
    if (!lazy) {
      setClientFirst(event.first);
      setClientRows(event.rows);
      return;
    }
    if (!onPage) return;
    onPage({
      page: event.page ?? 0,
      rows: event.rows,
      first: event.first,
    });
  };

  const handleSortEvent = (event: DataTableSortEvent) => {
    if (!onSort) return;
    onSort({
      sortField: event.sortField ?? "",
      sortOrder: event.sortOrder ?? null,
    });
  };

  const handleRowClickEvent = (event: DataTableRowClickEvent) => {
    if (!onRowClick) return;
    onRowClick(event.data as T);
  };

  const handleExportCsv = () => {
    tableRef.current?.exportCSV({ selectionOnly: false });
  };

  const handleActionCellClick = (event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
  };

  const isInitialLoading = loading && data.length === 0;
  const isRefetching = loading && data.length > 0;
  const skeletonRowCount = Math.min(Math.max(rowsPerPage, 5), 8);
  const skeletonWidths = ["72%", "88%", "58%", "80%"];

  const tableHeader = (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <InputText
              value={activeSearchValue}
              onChange={handleGlobalFilterChange}
              placeholder={searchPlaceholder}
              className="w-full pl-8 pr-8 text-sm"
              aria-label={searchPlaceholder}
            />
            {activeSearchValue ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Aramayı temizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0.5 text-slate-400 hover:text-slate-600"
              >
                <i className="pi pi-times text-xs" />
              </button>
            ) : null}
          </div>

          {hasActiveFilters ? (
            <Button
              type="button"
              label="Filtreleri Temizle"
              icon="pi pi-filter-slash"
              severity="secondary"
              outlined
              size="small"
              onClick={handleClearFilters}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          {enableExport ? (
            <Button
              type="button"
              label="CSV Dışa Aktar"
              icon="pi pi-download"
              severity="secondary"
              outlined
              size="small"
              disabled={isInitialLoading}
              onClick={handleExportCsv}
            />
          ) : null}
        </div>
      </div>

      {filterBar ? (
        <div className="flex flex-wrap items-end gap-2.5 border-t border-slate-100 pt-3">
          {filterBar}
        </div>
      ) : null}
    </div>
  );

  const lazyDataTableProps = lazy
    ? {
        lazy: true as const,
        totalRecords: Math.max(totalRecords ?? 0, data.length),
        ...(sortField !== undefined ? { sortField } : {}),
        ...(sortOrder !== undefined ? { sortOrder } : {}),
        ...(onSort ? { onSort: handleSortEvent } : {}),
      }
    : {
        lazy: false as const,
        filters,
        onFilter: handleFilterEvent,
        globalFilterFields: resolvedGlobalFields,
        ...(showColumnFilters ? { filterDisplay: "row" as const } : {}),
      };

  return (
    <div className="erp-datatable overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="relative border-b border-slate-200 bg-white px-4 py-3">
        {tableHeader}
        {isRefetching ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-blue-100/70"
          >
            <div className="erp-indeterminate-bar h-full rounded-full bg-blue-500" />
          </div>
        ) : null}
      </div>

      {isInitialLoading ? (
        <div role="status" aria-busy="true" aria-label="Veriler yükleniyor">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  {columns.map((col) => (
                    <th
                      key={col.field}
                      style={col.width ? { minWidth: col.width } : undefined}
                      className={`whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 ${
                        col.align === "right"
                          ? "text-right"
                          : col.align === "center"
                            ? "text-center"
                            : "text-left"
                      }`}
                    >
                      {col.header}
                    </th>
                  ))}
                  {rowActions ? (
                    <th
                      style={{ width: "8rem", minWidth: "8rem" }}
                      className="whitespace-nowrap px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {rowActionsHeader}
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Array.from({ length: skeletonRowCount }).map((_, rowIndex) => (
                  <tr key={rowIndex} className="even:bg-slate-50/50">
                    {columns.map((col, colIndex) => (
                      <td key={col.field} className="px-4 py-3">
                        <Skeleton
                          height="1rem"
                          width={
                            skeletonWidths[(rowIndex + colIndex) % skeletonWidths.length]
                          }
                          borderRadius="6px"
                          className={
                            col.align === "right"
                              ? "ml-auto"
                              : col.align === "center"
                                ? "mx-auto"
                                : undefined
                          }
                        />
                      </td>
                    ))}
                    {rowActions ? (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Skeleton
                            width="1.75rem"
                            height="1.75rem"
                            borderRadius="6px"
                          />
                          <Skeleton
                            width="1.75rem"
                            height="1.75rem"
                            borderRadius="6px"
                          />
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3">
            <Skeleton width="10rem" height="0.9rem" borderRadius="6px" />
            <Skeleton width="12rem" height="1.5rem" borderRadius="6px" />
          </div>
        </div>
      ) : (
        <DataTable<T[]>
          ref={tableRef}
          value={data}
          dataKey={dataKey}
          size="small"
          stripedRows
          rowHover={Boolean(onRowClick)}
          paginator
          first={resolvedFirst}
          rows={resolvedRows}
          onPage={handlePageEvent}
          rowsPerPageOptions={rowsPerPageOptions}
          paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
          currentPageReportTemplate="{first} - {last} / Toplam {totalRecords} kayıt"
          emptyMessage={emptyMessage}
          exportFilename={exportFilename}
          {...(onRowClick
            ? {
                onRowClick: handleRowClickEvent,
                rowClassName: () => "cursor-pointer",
              }
            : {})}
          {...lazyDataTableProps}
          pt={{
            paginator: {
              root: {
                className:
                  "border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600",
              },
            },
          }}
          scrollable
        >
          {columns.map((col) => (
            <Column
              key={col.field}
              field={col.field}
              header={col.header}
              sortable={col.sortable ?? true}
              filter={showColumnFilters && col.filter !== false}
              filterPlaceholder={col.filterPlaceholder ?? "Filtrele..."}
              filterElement={col.filterElement}
              showFilterMenu={false}
              showClearButton={false}
              align={col.align}
              alignHeader={col.align}
              style={col.width ? { minWidth: col.width } : undefined}
              body={col.body}
              exportable={col.exportable ?? true}
              className={col.className}
            />
          ))}

          {rowActions ? (
            <Column
              header={rowActionsHeader}
              exportable={false}
              align="right"
              alignHeader="right"
              style={{ width: "8rem", minWidth: "8rem" }}
              body={(rowData: T) => (
                <div
                  className="inline-flex items-center justify-end gap-1"
                  onClick={handleActionCellClick}
                >
                  {rowActions(rowData)}
                </div>
              )}
            />
          ) : null}
        </DataTable>
      )}
    </div>
  );
}
