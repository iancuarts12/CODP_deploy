import React, { useState, useMemo, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { API_BASE } from '../api/apiClient';

export default function TableWithSidebar({ 
  data, 
  columns, 
  loading, 
  error, 
  itemsPerPage = 10,
  statusOptions = ["All", "Active", "Inactive"],
  statusField = "status",
  currentStatusFilter,
  onStatusFilterChange,
  emptyMessage = "No records found",
  rowKeyField = "id",
  additionalFilters = {},
  fixedRightColumns = [],
  noCompress = false,
  viewToggleButtons = null,
  viewMode = "table",
  visibleColumns = {},
  onRowClick = null,
  sidebarActions = null,
  resetKey = 0,
  initialSelectedRowID = null,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState(null);
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  const [sidebarWidth, setSidebarWidth] = useState(512); // 32rem = 512px
  const [isResizing, setIsResizing] = useState(false);
  const isFirstMount = useRef(true);
  const tableRef = useRef(null);
  const sidebarRef = useRef(null);
  const baseTableHeight = useRef(null);

  // Capture the unselected table height (no sidebar content yet)
  useEffect(() => {
    if (viewMode === "sidebar" && tableRef.current && !selectedRow) {
      baseTableHeight.current = tableRef.current.offsetHeight;
    }
  }, [viewMode, currentPage, data.length]);

  // Always capture table height in table mode so it's ready when switching to sidebar
  useEffect(() => {
    if (viewMode === "table" && tableRef.current) {
      baseTableHeight.current = tableRef.current.offsetHeight;
    }
  }, [viewMode, currentPage, data.length]);

  // Apply the stored height to sidebar whenever a row is selected
  useEffect(() => {
    if (viewMode === "sidebar" && sidebarRef.current && baseTableHeight.current) {
      sidebarRef.current.style.height = `${baseTableHeight.current}px`;
    }
  }, [viewMode, selectedRow, currentPage, data.length]);

  // Set initial selected row when data loads and initialSelectedRowID is provided
  useEffect(() => {
    if (initialSelectedRowID && data.length > 0) {
      const foundRow = data.find(row => row[rowKeyField] === initialSelectedRowID);
      if (foundRow) {
        setSelectedRow(foundRow);
        if (onRowClick) {
          onRowClick(foundRow);
        }
      }
    }
  }, [initialSelectedRowID, data, rowKeyField, onRowClick]);

  // Sync selectedRow with fresh data whenever data updates
  useEffect(() => {
    if (selectedRow) {
      const fresh = data.find(row => row[rowKeyField] === selectedRow[rowKeyField]);
      if (fresh) setSelectedRow(fresh);
    }
  }, [data]);

  // Handle sidebar resize
  useEffect(() => {
    if (!isResizing) return;

    // Prevent text selection during resize
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    // Prevent iframe/image from capturing mouse events
    document.body.style.pointerEvents = 'none';

    const handleMouseMove = (e) => {
      const newWidth = window.innerWidth - e.clientX;
      // Constrain width between 400px and 800px
      const constrainedWidth = Math.max(400, Math.min(800, newWidth));
      setSidebarWidth(constrainedWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      // Re-enable text selection and pointer events
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      document.body.style.pointerEvents = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      // Cleanup in case component unmounts during resize
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      document.body.style.pointerEvents = '';
    };
  }, [isResizing]);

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
      setSelectedRow(null);
    });
  }, [resetKey]);

  // Filter columns based on visibility (all columns visible by default)
  const displayedColumns = useMemo(() => {
    const dataColumns = columns.filter(col => col.key !== "actions");
    
    // Check if user has made any explicit selections
    const hasUserMadeSelection = dataColumns.some(
      (col) => visibleColumns[col.key] !== undefined
    );
    
    // Check if all columns are explicitly unchecked
    const allUnchecked = dataColumns.every(
      (col) => visibleColumns[col.key] === false
    );
    
    // If user unchecked everything, find the ID column to keep as fallback
    const idColumnKey = allUnchecked
      ? dataColumns.find((col) => 
          col.key === "docID" || 
          col.key === "propertyID" || 
          col.key === "icsID" ||
          col.key === "employeeID"
        )?.key
      : null;
    
    return columns.filter(col => {
      // Always show actions column
      if (col.key === "actions") return true;
      
      // If all unchecked, only show the ID column
      if (allUnchecked && col.key === idColumnKey) return true;
      if (allUnchecked) return false;
      
      // Default: show all columns initially, then respect user selections
      if (!hasUserMadeSelection) return true;
      
      // Respect user selection
      return visibleColumns[col.key] !== false;
    });
  }, [columns, visibleColumns]);

  // Filter data by status and additional filters if provided
  let filteredData = data;
  
  // Apply status filter
  if (currentStatusFilter && currentStatusFilter !== "All") {
    filteredData = filteredData.filter(row => row[statusField] === currentStatusFilter);
  }
  
  // Apply additional filters
  if (Object.keys(additionalFilters).length > 0) {
    filteredData = filteredData.filter(row => {
      return Object.entries(additionalFilters).every(([key, value]) => {
        if (!value) return true;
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

  // Match sidebar height to table height
  useEffect(() => {
  }, [viewMode, currentPage, data.length, selectedRow]);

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

  const handleRowClick = (row) => {
    setSelectedRow(row);
    if (onRowClick) {
      onRowClick(row);
    }
  };

  // Helper: valid file path (not PDF metadata/binary stored in varchar)
  const isValidFilePath = (val) => {
    if (!val || typeof val !== "string") return false;
    const v = val.trim();
    if (v.startsWith("%PDF") || v.startsWith("data:") || v.length > 500) return false;
    return v.includes("/") || /\.(pdf|docx)$/i.test(v);
  };

  // Helper function to get file URL for preview
  const getFileUrl = (row) => {
    const pathOrName = row.filePath || row.filename || row.fileName || row.fileUpload;
    if (!pathOrName || !isValidFilePath(pathOrName)) return null;
    const base = `${API_BASE}`;
    if (pathOrName.startsWith("/")) return `${base}${pathOrName}`;
    return `${base}/storage/documents/${pathOrName}`;
  };

  const isPdf = (row) => {
    const pathOrName = row.filePath || row.filename || row.fileName || row.fileUpload;
    return pathOrName && /\.pdf$/i.test(String(pathOrName));
  };

  const isDocx = (row) => {
    const pathOrName = row.filePath || row.filename || row.fileName || row.fileUpload;
    return pathOrName && /\.docx$/i.test(String(pathOrName));
  };

  const isImage = (row) => {
    const pathOrName = row.filePath || row.filename || row.fileName || row.fileUpload;
    return pathOrName && /\.(jpg|jpeg|png|gif|webp)$/i.test(String(pathOrName));
  };

  if (loading) {
    return (
      <div className="mt-4 bg-white rounded-lg shadow">
        <div className="p-6 text-center text-gray-500">
          Loading...
        </div>
      </div>
    );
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
    <div className={`mt-4 w-full ${viewMode === "sidebar" ? "flex flex-col lg:flex-row gap-4" : ""}`}>
      {/* Table Section */}
      <div ref={tableRef} className={`bg-white rounded-lg shadow ${viewMode === "sidebar" ? "flex-1 min-w-0 flex flex-col overflow-hidden" : ""}`}>
        {/* Status Filters + View Toggle */}
        {(statusOptions && statusOptions.length > 0) || viewToggleButtons ? (
          <div className="border-b border-gray-200 px-4 sm:px-6 py-2 flex gap-2 sm:gap-4 items-center justify-between overflow-x-auto">
            <div className="flex gap-2 flex-nowrap">
              {statusOptions && statusOptions.map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusFilterChange(status)}
                  className={`px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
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
              <div className="hidden lg:flex gap-2">
                {viewToggleButtons}
              </div>
            )}
          </div>
        ) : null}

        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-gray-200">
          {currentData.length > 0 ? (
            currentData.map((row) => (
              <div 
                key={row[rowKeyField]}
                onClick={() => handleRowClick(row)}
                className="p-4 hover:bg-gray-50 transition cursor-pointer"
              >
                {/* Card Content - 2 column grid for all fields */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 mb-3">
                  {displayedColumns
                    .filter(col => 
                      col.key !== "actions" && 
                      col.key !== statusField &&
                      col.key !== 'docDescription' &&
                      col.key !== 'description' &&
                      col.key !== 'descriptions' &&
                      row[col.key] != null &&
                      row[col.key] !== "" &&
                      row[col.key] !== "—"
                    )
                    .map((column) => (
                      <div key={column.key}>
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          {column.label}
                        </p>
                        <p className="text-sm text-gray-900 mt-0.5 break-words">
                          {column.render 
                            ? column.render(row[column.key], row, "card")
                            : row[column.key]}
                        </p>
                      </div>
                    ))}
                  
                  {/* Description field - full width after other fields */}
                  {displayedColumns
                    .filter(col => 
                      (col.key === 'docDescription' || 
                       col.key === 'description' || 
                       col.key === 'descriptions') &&
                      row[col.key] != null &&
                      row[col.key] !== "" &&
                      row[col.key] !== "—"
                    )
                    .map((column) => (
                      <div key={column.key} className="col-span-2">
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          {column.label}
                        </p>
                        <p className="text-sm text-gray-900 mt-0.5 break-words">
                          {column.render 
                            ? column.render(row[column.key], row, "card")
                            : row[column.key]}
                        </p>
                      </div>
                    ))}
                </div>

                {/* Card Footer - Status and Actions on same line */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                  {/* Status on the left */}
                  <div>
                    {row[statusField] && displayedColumns.find(col => col.key === statusField) && (
                      displayedColumns.find(col => col.key === statusField)?.render 
                        ? displayedColumns.find(col => col.key === statusField).render(row[statusField], row, "card")
                        : <span className="text-sm">{row[statusField]}</span>
                    )}
                  </div>
                  
                  {/* Actions on the right */}
                  {displayedColumns.find(col => col.key === "actions") && (
                    <div onClick={(e) => e.stopPropagation()}>
                      {displayedColumns.find(col => col.key === "actions").render(null, row, "card")}
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="px-6 py-8 text-center text-gray-500">
              {emptyMessage}
            </div>
          )}
        </div>

        {/* Desktop Table View */}
        <div className={`hidden lg:block overflow-x-auto ${viewMode === "sidebar" ? "flex-1 overflow-y-auto" : ""}`}>
          <table className={`w-full ${noCompress ? "min-w-max" : ""}`}>
            <thead className="bg-gray-100 border-b border-gray-200">
              <tr>
                {displayedColumns.map((column) => {
                  const isFixedRight = fixedRightColumns.includes(column.key);
                  const isActions = column.key === "actions";
                  const isSorted = sortColumn === column.key;

                  return (
                    <th 
                      key={column.key}
                      onClick={() => handleSort(column.key)}
                      className={`px-6 py-2 text-left text-xs font-semibold text-main uppercase tracking-wider whitespace-nowrap ${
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
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {currentData.length > 0 ? (
                <>
                  {currentData.map((row) => (
                  <tr 
                    key={row[rowKeyField]} 
                    onClick={() => handleRowClick(row)}
                    className={`group hover:bg-gray-50 transition ${
                      (viewMode === "sidebar" || onRowClick) ? "cursor-pointer" : ""
                    } ${
                      viewMode === "sidebar" && selectedRow && selectedRow[rowKeyField] === row[rowKeyField] 
                        ? "bg-blue-50 hover:bg-blue-50" 
                        : ""
                    }`}
                  >
                    {displayedColumns.map((column) => {
                      const isFixedRight = fixedRightColumns.includes(column.key);
                      const isActions = column.key === "actions";

                      return (
                        <td 
                          key={`${row[rowKeyField]}-${column.key}`}
                          className={`px-6 py-2 text-sm ${column.className || "text-gray-900"} whitespace-nowrap overflow-hidden text-ellipsis ${
                            isFixedRight
                              ? `sticky right-0 z-10 bg-white group-hover:bg-gray-50 ${isActions ? "min-w-[120px]" : ""}`
                              : ""
                          }`}
                        >
                          {column.render 
                            ? column.render(row[column.key], row, "table") 
                            : row[column.key]}
                        </td>
                      );
                    })}
                  </tr>
                  ))}
                  {/* Filler rows to maintain consistent table height */}
                  {Array.from({ length: Math.max(0, itemsPerPage - currentData.length) }).map((_, i) => (
                    <tr key={`filler-${i}`} className="pointer-events-none select-none">
                      {displayedColumns.map((column) => (
                        <td key={column.key} className="px-6 py-2 text-sm">&nbsp;</td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : (
                <>
                  <tr>
                    <td colSpan={displayedColumns.length} className="px-6 py-8 text-center text-gray-500">
                      {emptyMessage}
                    </td>
                  </tr>
                  {Array.from({ length: itemsPerPage - 1 }).map((_, i) => (
                    <tr key={`filler-empty-${i}`} className="pointer-events-none select-none">
                      {displayedColumns.map((column) => (
                        <td key={column.key} className="px-6 py-2 text-sm">&nbsp;</td>
                      ))}
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination and Info Bar */}
        <div className="border-t border-gray-200 px-4 sm:px-6 py-3 flex items-center justify-between flex-wrap gap-3">
          {/* Pagination Controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="cursor-pointer px-2 sm:px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              &lt;
            </button>
            
            {/* Show first page + ellipsis when on last pages - hide on mobile if too many pages */}
            {totalPages > 5 && currentPage >= totalPages - 2 && (
              <>
                <button
                  onClick={() => setCurrentPage(1)}
                  className="hidden sm:block cursor-pointer px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main hover:bg-gray-50"
                >
                  1
                </button>
                <span className="hidden sm:inline text-gray-500">...</span>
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
                // On mobile, show fewer page numbers
                const showOnMobile = totalPages <= 3 || Math.abs(pageNum - currentPage) <= 1;
                return pageNum <= totalPages && pageNum >= 1 ? (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`cursor-pointer px-2 sm:px-3 py-1 rounded-md text-sm font-medium transition ${
                      currentPage === pageNum
                        ? "bg-main text-white"
                        : "border border-gray-300 text-main hover:bg-gray-50"
                    } ${showOnMobile ? "" : "hidden sm:block"}`}
                  >
                    {pageNum}
                  </button>
                ) : null;
              })}
            </div>

            {totalPages > 5 && currentPage < totalPages - 2 && (
              <>
                <span className="hidden sm:inline text-gray-500">...</span>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  className="hidden sm:block cursor-pointer px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main hover:bg-gray-50"
                >
                  {totalPages}
                </button>
              </>
            )}

            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="cursor-pointer px-2 sm:px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              &gt;
            </button>
          </div>

          {/* Record Count */}
          <div className="text-xs sm:text-sm text-gray-600">
            {totalRecords > 0 ? `${startIndex + 1}-${Math.min(endIndex, totalRecords)} of ${totalRecords}` : `0 of 0`}
          </div>
        </div>
      </div>

      {/* Sidebar Detail Panel - FIXED */}
      {viewMode === "sidebar" && (
        <div className="relative hidden lg:flex flex-shrink-0">
          {/* Resize Handle */}
          <div
            className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-main transition-colors z-10 group"
            onMouseDown={() => setIsResizing(true)}
          >
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-12 bg-gray-300 rounded-full group-hover:bg-main transition-colors" />
          </div>
          
          <div 
            ref={sidebarRef} 
            className="bg-white rounded-lg shadow flex flex-col overflow-hidden ml-1"
            style={{ width: `${sidebarWidth}px`, minWidth: '400px', maxWidth: '800px' }}
          >
          {selectedRow ? (
            <div className="flex flex-col h-full">
              {/* Document Preview Section - Fixed height */}
              <div className="bg-gray-100 p-4 flex-shrink-0 border-b border-gray-200 flex flex-col" style={{ height: '300px', minHeight: '300px', maxHeight: '300px' }}>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-semibold text-gray-900 uppercase tracking-wide">
                    Document Preview
                  </label>
                  {sidebarActions && (
                    <div className="flex gap-2">
                      {sidebarActions(selectedRow)}
                    </div>
                  )}
                </div>
                <div className="border-2 border-gray-300 rounded-lg p-2 bg-white flex-1 flex flex-col items-center justify-center min-h-0">
                  {getFileUrl(selectedRow) ? (
                    isPdf(selectedRow) ? (
                      <iframe
                        src={getFileUrl(selectedRow)}
                        className="w-full h-full rounded"
                        title="Document Preview"
                      />
                    ) : isDocx(selectedRow) ? (
                      <div className="text-center">
                        <svg className="w-12 h-12 text-blue-500 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                        </svg>
                        <p className="text-gray-700 font-medium text-xs">{selectedRow.filePath?.split("/").pop() || selectedRow.filename || selectedRow.fileName}</p>
                        <p className="text-xs text-gray-500 mt-1">DOCX preview not available</p>
                        <a href={getFileUrl(selectedRow)} target="_blank" rel="noopener noreferrer" className="text-red hover:text-redHover text-xs font-medium mt-1 inline-block">
                          Download file
                        </a>
                      </div>
                    ) : isImage(selectedRow) ? (
                      <img
                        src={getFileUrl(selectedRow)}
                        alt="Document Preview"
                        className="max-w-full max-h-full object-contain rounded"
                      />
                    ) : (
                      <div className="text-center">
                        <p className="text-gray-700 font-medium text-xs mb-1">{selectedRow.filePath?.split("/").pop() || selectedRow.filename || selectedRow.fileName}</p>
                        <p className="text-xs text-gray-500">File type not supported</p>
                        <a href={getFileUrl(selectedRow)} target="_blank" rel="noopener noreferrer" className="text-red hover:text-redHover text-xs font-medium mt-1 inline-block">
                          Download file
                        </a>
                      </div>
                    )
                  ) : (
                    <p className="text-gray-500 text-xs">No file preview available</p>
                  )}
                </div>
              </div>

              {/* Details Grid - Scrollable, fills remaining space */}
              <div className="p-4 overflow-y-auto flex-1 min-h-0">
                <div className="grid grid-cols-2 gap-3">
                  {displayedColumns
                    .filter(col => col.key !== "actions")
                    .map((column) => {
                      // Description fields should span full width
                      const isDescriptionField = column.key === 'docDescription' || column.key === 'description' || column.key === 'descriptions';
                      
                      return (
                        <div key={column.key} className={`flex flex-col ${isDescriptionField ? 'col-span-2' : ''}`}>
                          <dt className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                            {column.label}
                          </dt>
                          <dd className={`${column.className || "text-sm text-gray-900"} break-words font-medium`}>
                            {column.render && column.key !== "actions"
                              ? column.render(selectedRow[column.key], selectedRow, "sidebar")
                              : selectedRow[column.key] || "—"}
                          </dd>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <p className="text-center">
                Select a row to view details
              </p>
            </div>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
