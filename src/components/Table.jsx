import React, { useState, useMemo, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import PageLoader from "./PageLoader";

export default function Table({ 
  data, 
  columns, 
  loading, 
  error, 
  itemsPerPage = 10,
  statusOptions = ["All", "Active", "Inactive"],
  statusField = "status",
  statusMapping = {},
  currentStatusFilter,
  onStatusFilterChange,
  emptyMessage = "No records found",
  onRowAction,
  onRowClick,
  rowKeyField = "id",
  additionalFilters = {},
  fixedRightColumns = [],
  noCompress = false,
  viewToggleButtons = null,
  visibleColumns = {},
  resetKey = 0,
  initialSelectedRowID = null,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  const [highlightedRowID, setHighlightedRowID] = useState(initialSelectedRowID || null);
  const isFirstMount = useRef(true);
  const hasNavigatedToRow = useRef(false);

  // Clear highlight after 3 seconds
  useEffect(() => {
    if (!highlightedRowID) return;
    const timer = setTimeout(() => setHighlightedRowID(null), 3000);
    return () => clearTimeout(timer);
  }, [highlightedRowID]);

  // Reset sorting when resetKey changes (skip first mount)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    flushSync(() => {
      setSortColumn(null);
      setSortDirection("asc");
      setCurrentPage(1);
    });
  }, [resetKey]);

  // Filter columns based on visibility (all columns visible by default)
  const displayedColumns = useMemo(() => {
    // Get all non-action columns
    const dataColumns = columns.filter((col) => col.key !== "actions");
    
    // Check if all columns are explicitly unchecked
    const allUnchecked = dataColumns.every(
      (col) => visibleColumns[col.key] === false
    );
    
    // If user unchecked everything, find the ID/details column to keep as fallback
    const idColumnKey = allUnchecked
      ? dataColumns.find((col) => 
          col.key === "docID" || 
          col.key === "propertyID" ||
          col.key === "employeeID" ||
          col.key === "details"
        )?.key
      : null;
    
    return columns.filter(col => {
      // Always show actions column
      if (col.key === "actions") return true;
      
      // If all unchecked, only show the ID/details column
      if (allUnchecked && col.key === idColumnKey) return true;
      if (allUnchecked) return false;
      
      // Respect user selection
      return visibleColumns[col.key] !== false;
    });
  }, [columns, visibleColumns]);

  // Filter data by status and additional filters if provided
  let filteredData = data;
  
  // Apply status filter
  if (currentStatusFilter && currentStatusFilter !== "All") {
    // Use statusMapping if provided, otherwise compare directly
    const filterValue = statusMapping[currentStatusFilter] !== undefined 
      ? statusMapping[currentStatusFilter] 
      : currentStatusFilter;
    filteredData = filteredData.filter(row => row[statusField] === filterValue);
  }
  
  // Apply additional filters (like position)
  if (Object.keys(additionalFilters).length > 0) {
    filteredData = filteredData.filter(row => {
      return Object.entries(additionalFilters).every(([key, value]) => {
        if (!value) return true; // Skip empty filter values
        return row[key] === value;
      });
    });
  }

  // Apply sorting
  const sortedData = useMemo(() => {
    if (!sortColumn) return filteredData;
    
    const sorted = [...filteredData];
    sorted.sort((a, b) => {
      const aVal = a[sortColumn];
      const bVal = b[sortColumn];
      
      // Handle null/undefined values
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return sortDirection === "asc" ? 1 : -1;
      if (bVal == null) return sortDirection === "asc" ? -1 : 1;
      
      // Compare based on type
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }
      
      // String comparison
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      return sortDirection === "asc" 
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });
    
    return sorted;
  }, [filteredData, sortColumn, sortDirection]);

  const totalPages = Math.ceil(sortedData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentData = sortedData.slice(startIndex, endIndex);
  const totalRecords = sortedData.length;

  // Navigate to the page containing the initially selected row
  useEffect(() => {
    if (initialSelectedRowID && !hasNavigatedToRow.current && sortedData.length > 0) {
      // Find the index of the selected row in the sorted data
      const rowIndex = sortedData.findIndex(
        row => String(row[rowKeyField]) === String(initialSelectedRowID)
      );
      
      if (rowIndex !== -1) {
        // Calculate which page this row is on
        const pageNumber = Math.floor(rowIndex / itemsPerPage) + 1;
        setCurrentPage(pageNumber);
        hasNavigatedToRow.current = true;
      }
    }
  }, [initialSelectedRowID, sortedData, rowKeyField, itemsPerPage]);

  const handleStatusFilterChange = (status) => {
    if (onStatusFilterChange) {
      onStatusFilterChange(status);
    }
    setCurrentPage(1);
  };

  const handleSort = (columnKey) => {
    if (columnKey === "actions") return; // Don't sort actions column
    
    if (sortColumn === columnKey) {
      // Toggle direction if same column is clicked
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      // Set new sort column with ascending direction
      setSortColumn(columnKey);
      setSortDirection("asc");
    }
    setCurrentPage(1); // Reset to first page when sorting
  };

  if (loading) {
    return <PageLoader />;
  }

  if (error) {
    return (
      <div className="mt-4 bg-white rounded-lg shadow">
        <div className="p-6 text-center text-red-500">
          Error: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 bg-white rounded-lg shadow">
      {/* Status Filters */}
      {statusOptions && statusOptions.length > 0 && (
        <div className="border-b border-gray-200 px-6 py-2 flex gap-4 items-center justify-between">
          <div className="flex gap-2">
            {statusOptions.map((status) => (
              <button
                key={status}
                onClick={() => handleStatusFilterChange(status)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition cursor-pointer ${
                  currentStatusFilter === status
                    ? "bg-main text-white"
                    : "border-2 border-gray-200 text-main hover:bg-gray-200"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          {viewToggleButtons && (
            <div className="flex gap-2">
              {viewToggleButtons}
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className={`w-full ${noCompress ? "min-w-max" : ""}`}>
          <thead className="bg-gray-100 border-b border-gray-200">
            <tr>
              {displayedColumns.map((column) => (
                (() => {
                  const isFixedRight = fixedRightColumns.includes(column.key);
                  const isActions = column.key === "actions";
                  const isSorted = sortColumn === column.key;

                  return (
                <th 
                  key={column.key}
                  onClick={() => handleSort(column.key)}
                  className={`px-6 py-1 text-left text-xs font-semibold text-main uppercase tracking-wider whitespace-nowrap ${
                    isFixedRight ? `sticky right-0 bg-gray-100 z-20 ${isActions ? "min-w-[120px]" : ""}` : ""
                  } ${isActions ? "cursor-not-allowed" : "cursor-pointer hover:bg-gray-200 transition"}`}
                >
                  <div className="flex items-center gap-2">
                    {column.label}
                    {!isActions && (
                      <span className="text-xs text-gray-500">
                        {isSorted ? (sortDirection === "asc" ? "↑" : "↓") : ""}
                      </span>
                    )}
                  </div>
                </th>
                  );
                })()
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {currentData.length > 0 ? (
              currentData.map((row) => (
                <tr 
                  key={row[rowKeyField]} 
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`group hover:bg-gray-50 transition ${onRowClick ? 'cursor-pointer' : ''} ${
                    highlightedRowID && String(row[rowKeyField]) === String(highlightedRowID)
                      ? 'bg-yellow-50 ring-2 ring-inset ring-yellow-300'
                      : ''
                  }`}
                >
                  {displayedColumns.map((column) => (
                    (() => {
                      const isFixedRight = fixedRightColumns.includes(column.key);
                      const isActions = column.key === "actions";

                      return (
                    <td 
                      key={`${row[rowKeyField]}-${column.key}`}
                      className={`px-6 py-1 text-sm ${column.className || "text-gray-900"} ${
                        isFixedRight
                          ? `sticky right-0 z-10 group-hover:bg-gray-50 ${
                              highlightedRowID && String(row[rowKeyField]) === String(highlightedRowID)
                                ? 'bg-yellow-50'
                                : 'bg-white'
                            } ${isActions ? "whitespace-nowrap min-w-[120px]" : ""}`
                          : ""
                      }`}
                    >
                      {column.render 
                        ? column.render(row[column.key], row) 
                        : row[column.key]}
                    </td>
                      );
                    })()
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={displayedColumns.length} className="px-6 py-1 text-center text-gray-500">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination and Info Bar */}
      <div className="border-t border-gray-200 px-6 py-2 flex items-center justify-between flex-wrap gap-4">
        {/* Pagination Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="cursor-pointer px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            &lt;
          </button>
          
          {totalPages > 5 && currentPage > 3 && (
            <>
              <button
                onClick={() => setCurrentPage(1)}
                className="cursor-pointer px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main hover:bg-gray-50"
              >
                1
              </button>
              <span className="text-gray-500">...</span>
            </>
          )}

          <div className="flex gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              return pageNum <= totalPages && pageNum >= 1 ? (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`cursor-pointer px-3 py-1 rounded-md text-sm font-medium transition ${
                    currentPage === pageNum
                      ? "bg-main text-white"
                      : "border border-gray-300 text-main hover:bg-gray-50"
                  }`}
                >
                  {pageNum}
                </button>
              ) : null;
            })}
          </div>

          {totalPages > 5 && currentPage < totalPages - 2 && (
            <>
              <span className="text-gray-500">...</span>
              <button
                onClick={() => setCurrentPage(totalPages)}
                className="cursor-pointer px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main hover:bg-gray-50"
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="cursor-pointer  px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            &gt;
          </button>
        </div>

        {/* Record Count */}
        <div className="text-sm text-gray-600">
          {totalRecords > 0 ? `${startIndex + 1}-${Math.min(endIndex, totalRecords)} of ${totalRecords}` : `0 of 0`}
        </div>
      </div>
    </div>
  );
}
