import React, { useState, useEffect } from 'react';
import { FaTimes, FaHistory } from 'react-icons/fa';

export default function VersionHistoryModal({ isOpen, onClose, itemID, itemType = 'document' }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState(null);

  useEffect(() => {
    if (isOpen && itemID) {
      fetchVersionHistory();
    }
  }, [isOpen, itemID, itemType]);

  const fetchVersionHistory = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const endpoint = itemType === 'document' 
        ? `${API_BASE}/api/versions/documents/${itemID}`
        : `${API_BASE}/api/versions/properties/${itemID}`;
      
      const response = await fetch(endpoint);
      const data = await response.json();
      
      if (data.success) {
        setVersions(data.versions);
        // Auto-select the first (current) version
        if (data.versions.length > 0) {
          setSelectedVersion(data.versions[0].versionNumber);
        }
      } else {
        setError('Failed to load version history');
      }
    } catch (err) {
      console.error('Error fetching version history:', err);
      setError('Failed to load version history');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const renderVersionDetails = (version) => {
    if (itemType === 'document') {
      const fileUrl = version.fileUpload 
        ? `${API_BASE}${version.fileUpload.startsWith('/') ? version.fileUpload : `/storage/documents/${version.fileUpload}`}`
        : null;
      const fileName = version.fileUpload?.split('/').pop() || 'Document file';
      const isDocx = fileName.toLowerCase().endsWith('.docx');
      const isPdf = fileName.toLowerCase().endsWith('.pdf');

      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Left Half - File Preview */}
          <div className="flex flex-col gap-2">
            <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Document Preview
            </label>
            <div className="border-2 border-gray-300 rounded-lg p-3 sm:p-4 bg-gray-50 min-h-[250px] sm:min-h-[400px] flex items-center justify-center">
              {fileUrl && isPdf ? (
                <iframe
                  src={fileUrl}
                  className="w-full h-[250px] sm:h-[400px] rounded"
                  title="Document Preview"
                />
              ) : fileUrl && isDocx ? (
                <div className="text-center">
                  <svg className="w-16 h-16 sm:w-20 sm:h-20 text-blue-500 mx-auto mb-3 sm:mb-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                  </svg>
                  <p className="text-gray-700 font-medium text-sm sm:text-base break-words px-2">{fileName}</p>
                  <p className="text-xs sm:text-sm text-gray-500 mt-2">DOCX preview not available</p>
                </div>
              ) : fileUrl ? (
                <div className="text-center">
                  <svg className="w-16 h-16 sm:w-20 sm:h-20 text-blue-500 mx-auto mb-3 sm:mb-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                  </svg>
                  <p className="text-gray-700 font-medium text-sm sm:text-base break-words px-2">{fileName}</p>
                  <a 
                    href={fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-xs sm:text-sm text-red hover:text-redHover mt-2 inline-block"
                  >
                    Open File
                  </a>
                </div>
              ) : (
                <p className="text-gray-500 text-sm">No file available</p>
              )}
            </div>
          </div>

          {/* Right Half - Document Details */}
          <div className="flex flex-col gap-2">
            <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Document Details
            </label>
            <div className="bg-gray-50 rounded-lg p-4 sm:p-6 space-y-3 sm:space-y-4">
              {version.referenCode && (
                <div className="border-b border-gray-200 pb-2 sm:pb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Reference Code</p>
                  <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{version.referenCode}</p>
                </div>
              )}
              
              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Document Type</p>
                <p className="text-sm sm:text-base font-medium text-gray-900 break-words">
                  {version.docType ? version.docType.charAt(0).toUpperCase() + version.docType.slice(1) : 'N/A'}
                </p>
              </div>

              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Subject</p>
                <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{version.subjects || 'N/A'}</p>
              </div>

              {version.docDescription && (
                <div className="border-b border-gray-200 pb-2 sm:pb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</p>
                  <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{version.docDescription}</p>
                </div>
              )}

              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Sender Name</p>
                <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{version.nameSender || 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Received By</p>
                <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{version.receivedByName || '—'}</p>
              </div>

              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                  version.docStatus === 'Ongoing' ? 'bg-yellow text-yellowDark' :
                  version.docStatus === 'Completed' ? 'bg-green text-greenDark' :
                  version.docStatus === 'For Archival' ? 'bg-orange text-orangeDark' :
                  version.docStatus === 'Archived' ? 'bg-red text-redDark' :
                  'bg-gray-200 text-gray-800'
                }`}>
                  {version.docStatus || 'N/A'}
                </span>
              </div>

              <div className="border-b border-gray-200 pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Document Date</p>
                <p className="text-sm sm:text-base font-medium text-gray-900">{formatDateOnly(version.datePassed)}</p>
              </div>

              <div className="pb-2 sm:pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Date Received</p>
                <p className="text-sm sm:text-base font-medium text-gray-900">{formatDateOnly(version.dateReceived)}</p>
              </div>
            </div>
          </div>
        </div>
      );
    } else {
      // Property version
      const fileUrl = version.fileUpload 
        ? `${API_BASE}${version.fileUpload.startsWith('/') ? version.fileUpload : `/storage/properties/${version.fileUpload}`}`
        : null;
      const fileName = version.fileUpload?.split('/').pop() || 'Property file';
      const isDocx = fileName.toLowerCase().endsWith('.docx');
      const isPdf = fileName.toLowerCase().endsWith('.pdf');

      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Half - File Preview */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Property File
            </label>
            <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50 min-h-[400px] flex items-center justify-center">
              {fileUrl && isPdf ? (
                <iframe
                  src={fileUrl}
                  className="w-full h-[400px] rounded"
                  title="Property File Preview"
                />
              ) : fileUrl && isDocx ? (
                <div className="text-center">
                  <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                  </svg>
                  <p className="text-gray-700 font-medium">{fileName}</p>
                  <p className="text-sm text-gray-500 mt-2">DOCX preview not available</p>
                </div>
              ) : fileUrl ? (
                <div className="text-center">
                  <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                  </svg>
                  <p className="text-gray-700 font-medium">{fileName}</p>
                  <a 
                    href={fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-sm text-red hover:text-redHover mt-2 inline-block"
                  >
                    Open File
                  </a>
                </div>
              ) : (
                <p className="text-gray-500">No file available</p>
              )}
            </div>
          </div>

          {/* Right Half - Property Details */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Property Details
            </label>
            <div className="bg-gray-50 rounded-lg p-6 space-y-4">
              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Property Name</p>
                <p className="text-base font-medium text-gray-900">{version.propertyName || 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">PAR No</p>
                <p className="text-base font-medium text-gray-900">{version.parNo || 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                  version.status === 'Serviceable' ? 'bg-green text-greenDark' :
                  version.status === 'Unserviceable' ? 'bg-orange text-orangeDark' :
                  version.status === 'For Repair' ? 'bg-yellow text-yellowDark' :
                  version.status === 'Condemned' ? 'bg-red text-redDark' :
                  'bg-gray-200 text-gray-800'
                }`}>
                  {version.status || 'N/A'}
                </span>
              </div>

              {version.description && (
                <div className="border-b border-gray-200 pb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</p>
                  <p className="text-base font-medium text-gray-900">{version.description}</p>
                </div>
              )}

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">End User</p>
                <p className="text-base font-medium text-gray-900">{version.endUserName || version.endUserID || 'N/A'}</p>
              </div>

              {version.endUserPosition && (
                <div className="border-b border-gray-200 pb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Position</p>
                  <p className="text-base font-medium text-gray-900">{version.endUserPosition}</p>
                </div>
              )}

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Unit Cost</p>
                <p className="text-base font-medium text-gray-900">₱{version.unitCost ? parseFloat(version.unitCost).toLocaleString() : 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Supplier</p>
                <p className="text-base font-medium text-gray-900">{version.supplier || 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Serial No</p>
                <p className="text-base font-medium text-gray-900">{version.serialNo || 'N/A'}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Date Acquired</p>
                <p className="text-base font-medium text-gray-900">{formatDateOnly(version.dateAcquired)}</p>
              </div>

              <div className="border-b border-gray-200 pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Unit</p>
                <p className="text-base font-medium text-gray-900">{version.unit || 'N/A'}</p>
              </div>

              <div className="pb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Est. Usage Life</p>
                <p className="text-base font-medium text-gray-900">{version.estUsageLife ? `${version.estUsageLife} years` : 'N/A'}</p>
              </div>
            </div>
          </div>
        </div>
      );
    }
  };

  const selectedVersionData = versions.find(v => v.versionNumber === selectedVersion);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        
        {/* Header with bg-main */}
        <div className="bg-main rounded-t-lg flex-shrink-0">
          <div className="p-4 sm:p-6 flex items-center justify-between">
            <h2 className="text-lg sm:text-2xl font-bold text-white">Version History</h2>
            
            <button
              onClick={onClose}
              className="text-white hover:text-gray-200 transition-colors p-2 hover:bg-white/10 rounded-lg"
            >
              <FaTimes className="text-lg sm:text-xl" />
            </button>
          </div>
        </div>

        {/* Version Selector - Below Header */}
        {!loading && !error && versions.length > 0 && (
          <div className="border-b border-gray-200 bg-gray-50 px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
              <label className="text-xs sm:text-sm font-semibold text-gray-700 uppercase tracking-wide whitespace-nowrap">
                Select Version:
              </label>
              <select
                value={selectedVersion || ''}
                onChange={(e) => setSelectedVersion(Number(e.target.value))}
                className="w-full sm:flex-1 px-3 sm:px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 bg-white cursor-pointer text-xs sm:text-sm font-medium"
              >
                {versions.map((version, index) => (
                  <option key={version.versionNumber} value={version.versionNumber}>
                    Version {version.versionNumber} - {formatDate(version.createdAt)}
                    {index === 0 ? ' (Current)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-4 sm:py-6 px-4 sm:px-6">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red"></div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {!loading && !error && versions.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <FaHistory className="text-4xl sm:text-5xl mx-auto mb-4 opacity-30" />
              <p className="text-base sm:text-lg">No version history available</p>
            </div>
          )}

          {!loading && !error && selectedVersionData && (
            <div className="space-y-4 sm:space-y-6">
              {/* Version Details */}
              {renderVersionDetails(selectedVersionData)}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-3 sm:p-4 bg-gray-50 flex-shrink-0">
          <button
            onClick={onClose}
            className="w-full px-4 sm:px-6 py-2.5 sm:py-3 bg-red text-white rounded-lg font-semibold text-sm sm:text-base uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
