import { useState, useEffect } from "react";
import { FaTimes, FaHistory } from "react-icons/fa";

export default function ICSVersionHistoryModal({ isOpen, onClose, icsID }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState(null);

  useEffect(() => {
    if (isOpen && icsID) fetchHistory();
  }, [isOpen, icsID]);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    setVersions([]);
    try {
      const res = await fetch(`${API_BASE}/ics/${icsID}/history`, {
        headers: {
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        }
      });
      if (!res.ok) { setError('Failed to load version history'); return; }
      const data = await res.json();
      if (data.success) {
        setVersions(data.versions);
        if (data.versions.length > 0) setSelectedVersion(data.versions[data.versions.length - 1].version);
      } else {
        setError('Failed to load version history');
      }
    } catch (err) {
      console.error('ICS history error:', err);
      setError('Failed to load version history');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => {
    if (!d) return 'N/A';
    return new Date(d).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const formatDateOnly = (d) => {
    if (!d) return 'N/A';
    return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const selectedData = versions.find(v => v.version === selectedVersion);

  const renderDetails = (v) => {
    const fileUrl = v.filePath ? `${API_BASE}${v.filePath}` : null;
    const isPdf = fileUrl && v.filePath?.toLowerCase().endsWith('.pdf');

    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Left — File Preview */}
        <div className="flex flex-col gap-2">
          <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">ICS File</label>
          <div className="border-2 border-gray-300 rounded-lg p-3 sm:p-4 bg-gray-50 min-h-[250px] sm:min-h-[400px] flex items-center justify-center">
            {fileUrl && isPdf ? (
              <iframe src={fileUrl} className="w-full h-[250px] sm:h-[400px] rounded" title="ICS Preview" />
            ) : fileUrl ? (
              <div className="text-center">
                <svg className="w-16 h-16 sm:w-20 sm:h-20 text-blue-500 mx-auto mb-3 sm:mb-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                </svg>
                <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs sm:text-sm text-red hover:text-redHover mt-2 inline-block">Open File</a>
              </div>
            ) : (
              <p className="text-gray-500 text-sm">No file available</p>
            )}
          </div>
        </div>

        {/* Right — ICS Details */}
        <div className="flex flex-col gap-2">
          <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">ICS Details</label>
          <div className="bg-gray-50 rounded-lg p-4 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto max-h-[400px]">
            {[
              { label: 'Property Name', value: v.propertyName },
              { label: 'Status', value: v.status, isStatus: true },
              { label: 'Quantity', value: v.quantity },
              { label: 'Unit', value: v.unit },
              { label: 'Unit Cost', value: v.unitCost ? `₱${parseFloat(v.unitCost).toLocaleString()}` : null },
              { label: 'Total Cost', value: v.totalCost ? `₱${parseFloat(v.totalCost).toLocaleString()}` : null },
              { label: 'Description', value: v.descriptions },
              { label: 'Inventory Item No.', value: v.inventoryItemNumber },
              { label: 'Est. Useful Life', value: v.estimatedUsefulLife ? `${v.estimatedUsefulLife} years` : null },
              { label: 'End User', value: v.endUserName },
              { label: 'Position', value: v.endUserPosition },
              !v.isOriginal && v.senderName && { label: 'Transferred From', value: v.senderName },
              !v.isOriginal && v.senderPosition && { label: 'Sender Position', value: v.senderPosition },
              !v.isOriginal && v.transferDate && { label: 'Transfer Date', value: formatDateOnly(v.transferDate) },
              { label: 'Created', value: formatDate(v.createdAt) },
            ].filter(Boolean).map(({ label, value, isStatus }) => (
              <div key={label} className="border-b border-gray-200 pb-2 sm:pb-3 last:border-b-0 last:pb-0">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</p>
                {isStatus ? (
                  <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                    value === 'Serviceable' ? 'bg-green text-greenDark' :
                    value === 'Unserviceable' ? 'bg-orange text-orangeDark' :
                    value === 'For Repair' ? 'bg-yellow text-yellowDark' :
                    value === 'Condemned' ? 'bg-red text-redDark' :
                    'bg-gray-200 text-gray-800'
                  }`}>
                    {value || 'N/A'}
                  </span>
                ) : (
                  <p className="text-sm sm:text-base font-medium text-gray-900 break-words">{value || '—'}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="bg-main rounded-t-lg shrink-0">
          <div className="p-4 sm:p-6 flex items-center justify-between">
            <h2 className="text-lg sm:text-2xl font-bold text-white">ICS Version History</h2>
            <button onClick={onClose} className="text-white hover:text-gray-200 transition p-2 hover:bg-white/10 rounded-lg">
              <FaTimes className="text-lg sm:text-xl" />
            </button>
          </div>
        </div>

        {/* Version Selector */}
        {!loading && !error && versions.length > 0 && (
          <div className="border-b border-gray-200 bg-gray-50 px-4 sm:px-6 py-3 sm:py-4 shrink-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
              <label className="text-xs sm:text-sm font-semibold text-gray-700 uppercase tracking-wide whitespace-nowrap">Select Version:</label>
              <select
                value={selectedVersion || ''}
                onChange={(e) => setSelectedVersion(Number(e.target.value))}
                className="w-full sm:flex-1 px-3 sm:px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 bg-white cursor-pointer text-xs sm:text-sm font-medium"
              >
                {[...versions].sort((a, b) => b.version - a.version).map((v, i, arr) => (
                  <option key={v.version} value={v.version}>
                    Version {v.version}{v.isOriginal ? ' — Original ICS' : ''}
                    {' — '}{formatDate(v.createdAt)}
                    {i === 0 ? ' (Current)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-4 sm:py-6 px-4 sm:px-6">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red"></div>
            </div>
          )}
          {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
          {!loading && !error && versions.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <FaHistory className="text-4xl sm:text-5xl mx-auto mb-4 opacity-30" />
              <p className="text-base sm:text-lg">No version history available</p>
            </div>
          )}
          {!loading && !error && selectedData && renderDetails(selectedData)}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-3 sm:p-4 bg-gray-50 shrink-0">
          <button onClick={onClose} className="w-full px-4 sm:px-6 py-2.5 sm:py-3 bg-red text-white rounded-lg font-semibold text-sm sm:text-base uppercase tracking-wide transition hover:bg-redHover cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
