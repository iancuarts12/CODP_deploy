import React, { useState, useRef, useEffect } from "react";
import { FaTimes } from "react-icons/fa";

export default function SearchableSelect({
  value = "",
  onChange,
  options = [],
  placeholder = "Search or select...",
  label = "",
  className = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [inputRef, setInputRef] = useState(null);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isOpen]);

  // Get display text for selected value
  const getDisplayText = () => {
    if (!value) return "";
    const option = options.find((opt) => opt.value === value);
    return option ? option.label : value;
  };

  // Filter options based on search term
  const filteredOptions = options.filter((option) => {
    if (!searchTerm) return true;
    return option.label.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const handleSelect = (optionValue) => {
    onChange(optionValue);
    setSearchTerm("");
    setIsOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setSearchTerm("");
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && (
        <label className="block text-sm font-medium text-main uppercase mb-1">
          {label}
        </label>
      )}
      
      <div className="relative">
        <input
          ref={(el) => setInputRef(el)}
          type="text"
          value={isOpen ? searchTerm : getDisplayText()}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          className="w-full h-10 px-4 pr-10 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent text-sm bg-white"
        />
        
        {value && !isOpen && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
          >
            <FaTimes size={14} />
          </button>
        )}
        
        {!value && (
          <svg
            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        )}
        
        {isOpen && inputRef && (
          <div
            className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-[100] max-h-60 overflow-auto"
            style={{
              top: `${inputRef.getBoundingClientRect().bottom + 4}px`,
              left: `${inputRef.getBoundingClientRect().left}px`,
              width: `${inputRef.getBoundingClientRect().width}px`,
            }}
          >
            {filteredOptions.length > 0 ? (
              <>
                {/* "All" option */}
                <button
                  type="button"
                  onMouseDown={() => handleSelect("")}
                  className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 transition cursor-pointer"
                >
                  <div className="font-medium text-gray-500">All</div>
                </button>
                
                {filteredOptions.map((option, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onMouseDown={() => handleSelect(option.value)}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer"
                  >
                    <div className="font-medium text-gray-900">{option.label}</div>
                  </button>
                ))}
              </>
            ) : (
              <div className="px-4 py-3 text-gray-500 text-sm">
                No options found
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
