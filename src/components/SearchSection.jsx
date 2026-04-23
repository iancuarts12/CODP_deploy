import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import SearchableSelect from "./SearchableSelect";

// Custom Date Input component that displays mm/dd/yyyy but uses native date picker
function DateInput({ value, onChange, min, max, placeholder = "mm/dd/yyyy", className, inputRef }) {
  const dateInputRef = useRef(null);
  const actualRef = inputRef || dateInputRef;

  // Format ISO date (yyyy-mm-dd) to display format (mm/dd/yyyy)
  const formatForDisplay = (isoDate) => {
    if (!isoDate) return "";
    const [year, month, day] = isoDate.split("-");
    return `${month}/${day}/${year}`;
  };

  const openPicker = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (actualRef.current) {
      actualRef.current.showPicker();
    }
  };

  return (
    <div className="relative" onClick={openPicker} style={{ cursor: "pointer" }}>
      {/* Display layer showing mm/dd/yyyy format */}
      <div
        className={`${className} pointer-events-none flex items-center justify-between`}
      >
        <span className={value ? "text-gray-900" : "text-gray-400"}>
          {value ? formatForDisplay(value) : placeholder}
        </span>
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </div>
      {/* Hidden native date input for picker functionality */}
      <input
        ref={actualRef}
        type="date"
        value={value || ""}
        onChange={onChange}
        min={min}
        max={max}
        className="sr-only"
        tabIndex={-1}
      />
    </div>
  );
}

export default function SearchSection({
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Search...",
  filters = [],
  filterValues = {},
  onFilterChange,
  showDateRange = false,
  dateRange = { start: "", end: "" },
  onDateRangeChange,
  showTimeRange = false,
  timeRange = { start: "", end: "" },
  onTimeRangeChange,
  onResetFilters,
  columns = [],
  visibleColumns = {},
  onColumnVisibilityChange,
}) {
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false);
  const [showEndDatePopover, setShowEndDatePopover] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const endDateRef = useRef(null);
  const endDateInputRef = useRef(null);

  // Update dropdown position when it opens
  useEffect(() => {
    if (isColumnDropdownOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom + window.scrollY + 8, // 8px gap (mt-2)
        left: rect.left, // Align left edge
        width: Math.max(rect.width, 250)
      });
    }
  }, [isColumnDropdownOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          buttonRef.current && !buttonRef.current.contains(event.target)) {
        setIsColumnDropdownOpen(false);
      }
    }

    if (isColumnDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isColumnDropdownOpen]);
  const handleFilterChange = (key, value, inputType) => {
    // For number inputs, strip out "-" and "e" characters
    if (inputType === "number") {
      const cleanedValue = value.replace(/[-e]/gi, "");
      if (onFilterChange) {
        onFilterChange(key, cleanedValue);
      }
      return;
    }
    if (onFilterChange) {
      onFilterChange(key, value);
    }
  };

  const handleDateRangeChange = (field, value) => {
    if (field === "start") {
      // When start date changes, reset the end date
      setShowEndDatePopover(false);
      if (onDateRangeChange) {
        onDateRangeChange({
          start: value,
          end: "",
        });
      }
      return;
    }

    if (field === "end" && dateRange.start && value) {
      const startDate = new Date(dateRange.start);
      const endDate = new Date(value);
      if (endDate < startDate) {
        setShowEndDatePopover(true);
        return;
      }
    }
    setShowEndDatePopover(false);
    if (onDateRangeChange) {
      onDateRangeChange({
        ...dateRange,
        [field]: value,
      });
    }
  };

  // Close popover when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (endDateRef.current && !endDateRef.current.contains(event.target)) {
        setShowEndDatePopover(false);
      }
    }

    if (showEndDatePopover) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [showEndDatePopover]);

  const handleTimeRangeChange = (field, value) => {
    if (onTimeRangeChange) {
      onTimeRangeChange({
        ...timeRange,
        [field]: value,
      });
    }
  };

  const handleReset = () => {
    if (onResetFilters) {
      onResetFilters();
      return;
    }

    // fallback: clear known values via provided change handlers
    if (onSearchChange) onSearchChange("");
    if (onFilterChange && Array.isArray(filters)) {
      filters.forEach((f) => {
        if (f && f.key) onFilterChange(f.key, "");
      });
    }
    if (showDateRange && onDateRangeChange) onDateRangeChange({ start: "", end: "" });
    if (showTimeRange && onTimeRangeChange) onTimeRangeChange({ start: "", end: "" });
  };

  // Get today's date in YYYY-MM-DD format for max date restriction
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const groupedFilters = [];
  let currentGroup = [];
  
  filters.forEach((filter) => {
    if (filter.type === "input") {
      currentGroup.push(filter);
    } else {
      if (currentGroup.length > 0) {
        groupedFilters.push({ type: "group", filters: currentGroup });
        currentGroup = [];
      }
      groupedFilters.push({ type: "single", filter });
    }
  });
  
  if (currentGroup.length > 0) {
    groupedFilters.push({ type: "group", filters: currentGroup });
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4 items-end">
        {/* Search Input */}
        <div className="w-full sm:w-auto sm:min-w-[250px]">
          <label className="block text-sm font-medium text-main uppercase mb-1">
            Keyword Search
          </label>
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-10 pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm"
            />
          </div>
        </div>

        {/* Date Range Filter */}
        {showDateRange && (
          <div className="w-full sm:w-auto">
            <label className="block text-sm font-medium text-main uppercase mb-1">
              Date Range
            </label>
            <div className="flex items-center gap-2">
              <DateInput
                value={dateRange.start}
                onChange={(e) => handleDateRangeChange("start", e.target.value)}
                max={getTodayDate()}
                className="flex-1 sm:w-auto sm:min-w-[140px] h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm bg-white"
              />
              <span className="text-gray-600 whitespace-nowrap">to</span>
              <div className="relative" ref={endDateRef}>
                <DateInput
                  value={dateRange.end}
                  onChange={(e) => handleDateRangeChange("end", e.target.value)}
                  min={dateRange.start || ""}
                  max={getTodayDate()}
                  inputRef={endDateInputRef}
                  className="flex-1 sm:w-auto sm:min-w-[140px] h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm bg-white"
                />
                {showEndDatePopover && (
                  <div className="absolute top-full left-0 mt-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md shadow-lg z-50 whitespace-nowrap text-sm">
                    <div className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                      The end date should be later than the start date
                    </div>
                    {/* Arrow */}
                    <div className="absolute -top-1 left-4 w-2 h-2 bg-red-50 border-l border-t border-red-200 transform rotate-45"></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Time Range Filter */}
        {showTimeRange && (
          <div className="w-full sm:w-auto">
            <label className="block text-sm font-medium text-main uppercase mb-1">
              Time Range
            </label>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={timeRange.start || ""}
                onChange={(e) => handleTimeRangeChange("start", e.target.value)}
                className="flex-1 sm:w-auto sm:min-w-[120px] h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm"
              />
              <span className="text-gray-600 whitespace-nowrap">to</span>
              <input
                type="time"
                value={timeRange.end || ""}
                onChange={(e) => handleTimeRangeChange("end", e.target.value)}
                className="flex-1 sm:w-auto sm:min-w-[120px] h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm"
              />
            </div>
          </div>
        )}

        {/* Dynamic Filters */}
        {groupedFilters.map((item, groupIndex) => {
          if (item.type === "group") {
            return (
              <div key={`group-${groupIndex}`} className="w-full sm:w-auto flex gap-2 sm:gap-4">
                {item.filters.map((filter) => (
                  <div key={filter.key} className="flex-1 sm:flex-none sm:min-w-[180px]">
                    <label className="block text-sm font-medium text-main uppercase mb-1">
                      {filter.label}
                    </label>
                    <input
                      type={filter.inputType || "text"}
                      value={filterValues[filter.key] || ""}
                      onChange={(e) => handleFilterChange(filter.key, e.target.value, filter.inputType)}
                      placeholder={filter.placeholder || ""}
                      min={filter.inputType === "number" ? 0 : undefined}
                      className="w-full h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm"
                    />
                  </div>
                ))}
              </div>
            );
          } else {
            const filter = item.filter;
            return (
              <div key={filter.key} className="w-full sm:w-auto sm:min-w-[200px]">
                {filter.type === "searchableSelect" ? (
                  <SearchableSelect
                    value={filterValues[filter.key] || ""}
                    onChange={(value) => handleFilterChange(filter.key, value)}
                    options={filter.options || []}
                    placeholder={filter.placeholder || "Search or select..."}
                    label={filter.label}
                  />
                ) : (
                  <>
                    <label className="block text-sm font-medium text-main uppercase mb-1">
                      {filter.label}
                    </label>
                    {filter.type === "input" ? (
                      <input
                        type={filter.inputType || "text"}
                        value={filterValues[filter.key] || ""}
                        onChange={(e) => handleFilterChange(filter.key, e.target.value, filter.inputType)}
                        placeholder={filter.placeholder || ""}
                        min={filter.inputType === "number" ? 0 : undefined}
                        className="w-full h-10 px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm"
                      />
                    ) : (
                      <select
                        value={filterValues[filter.key] || ""}
                        onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                        className="w-full h-10 px-4 py-2 pr-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent appearance-none bg-white text-sm"
                        style={{
                          backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                          backgroundPosition: 'right 0.5rem center',
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: '1.5em 1.5em',
                        }}
                      >
                        {!filter.noAllOption && <option value="">All</option>}
                        {filter.options?.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </>
                )}
              </div>
            );
          }
        })}
        
        {/* Column Visibility Dropdown */}
        {columns && columns.length > 0 && (
          <div className="w-full sm:w-auto relative">
            <button
              ref={buttonRef}
              onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
              className="w-full sm:w-auto px-4 py-2 bg-white border border-gray-300 text-main rounded-md text-sm hover:bg-gray-50 font-medium uppercase flex items-center justify-center gap-2"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              Columns
            </button>
            
            {isColumnDropdownOpen && createPortal(
              <div 
                ref={dropdownRef}
                className="fixed bg-white border border-gray-300 rounded-md shadow-lg z-[9999] min-w-[250px]"
                style={{
                  top: `${dropdownPosition.top}px`,
                  left: `${dropdownPosition.left}px`,
                }}
              >
                <div className="p-3 max-h-[400px] overflow-y-auto">
                  {(() => {
                    // Get all non-action columns
                    const dataColumns = columns.filter((col) => col.key !== "actions");
                    
                    // Check if user has made any explicit selections (any column explicitly set to true or false)
                    const hasUserMadeSelection = dataColumns.some(
                      (col) => visibleColumns[col.key] !== undefined
                    );
                    
                    // Check if all columns are explicitly unchecked
                    const allUnchecked = dataColumns.every(
                      (col) => visibleColumns[col.key] === false
                    );
                    
                    // If user unchecked everything, find the ID/details column to keep checked as fallback
                    const idColumnKey = allUnchecked
                      ? dataColumns.find((col) => 
                          col.key === "docID" || 
                          col.key === "propertyID" ||
                          col.key === "icsID" ||
                          col.key === "employeeID" ||
                          col.key === "details"
                        )?.key
                      : null;
                    
                    return dataColumns.map((column) => {
                      // Default to checked if user hasn't made any selections yet
                      // Otherwise use their explicit selection
                      // If all unchecked, only the ID column stays checked
                      let isChecked;
                      if (allUnchecked && column.key === idColumnKey) {
                        isChecked = true;
                      } else if (!hasUserMadeSelection) {
                        isChecked = true; // Default all checked initially
                      } else {
                        isChecked = visibleColumns[column.key] !== false;
                      }
                      
                      return (
                        <label
                          key={column.key}
                          className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded-md cursor-pointer text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (onColumnVisibilityChange) {
                                onColumnVisibilityChange(column.key, e.target.checked);
                              }
                            }}
                            className="rounded border-gray-300 cursor-pointer"
                          />
                          <span className="text-gray-700">{column.label}</span>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>,
              document.body
            )}
          </div>
        )}

        <div className="ml-auto">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 bg-white border border-gray-300 text-main rounded-md text-sm hover:bg-gray-50"
            aria-label="Reset filters"
          >
            Reset Filters
          </button>
        </div>
      </div>
    </div>
  );
}
