import React, { useState, useEffect } from 'react';
import { FaTimes, FaHistory, FaUser, FaClock, FaEdit, FaPlus, FaExchangeAlt, FaArchive } from 'react-icons/fa';
import { MdChangeCircle } from 'react-icons/md';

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

  const getChangeTypeIcon = (changeType) => {
    switch (changeType) {
      case 'CREATE':
        return <FaPlus className="text-green-500" />;
      case 'UPDATE':
        return <FaEdit className="text-blue-500" />;
      case 'STATUS_CHANGE':
        return <MdChangeCircle className="text-orange-500" />;
      case 'TRANSFER':
        return <FaExchangeAlt className="text-purple-500" />;
      case 'ARCHIVE':
        return <FaArchive className="text-gray-500" />;
      case 'CONDEMN':
        return <FaArchive className="text-red-500" />;
      default:
        return <FaHistory className="text-gray-500" />;
    }
  };

  const getChangeTypeBadge = (changeType) => {
    const badges = {
      CREATE: 'bg-green-100 text-green-800',
      UPDATE: 'bg-blue-100 text-blue-800',
      STATUS_CHANGE: 'bg-orange-100 text-orange-800',
      TRANSFER: 'bg-purple-100 text-purple-800',
      ARCHIVE: 'bg-gray-100 text-gray-800',
      CONDEMN: 'bg-red-100 text-red-800',
    };
    return badges[changeType] || 'bg-gray-100 text-gray-800';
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

  const getStatusBadge = (status) => {
    const statusMap = {
      'Ongoing': 'bg-yellow text-yellowDark',
      'Completed': 'bg-green text-greenDark',
      'For Archival': 'bg-orange text-orangeDark',
      'Archived': 'bg-red text-redDark',
    };
    return statusMap[status] || 'bg-gray-100 text-gray-800';
  };

  const capitalizeDocType = (docType) => {
    if (!docType) return 'N/A';
    // Handle special cases
    const typeMap = {
      'endorsement': 'Endorsement',
      'memorandum': 'Memorandum',
      'letters': 'Letters',
      'disposition': 'Disposition',
      'propertyDocument': 'Property Document',
      'others': 'Others',
    };
    return typeMap[docType] || docType.charAt(0).toUpperCase() + docType.slice(1);
  };

  const renderVersionDetails = (version) => {
    if (itemType === 'document') {
      return (
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-semibold">Subject:</span> {version.subjects || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Type:</span> {capitalizeDocType(version.docType)}
          </div>
          <div>
            <span className="font-semibold">Status:</span>{' '}
            <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusBadge(version.docStatus)}`}>
              {version.docStatus || 'N/A'}
            </span>
          </div>
          <div>
            <span className="font-semibold">Sender:</span> {version.nameSender || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Received By:</span> {version.receivedByName || version.receivedByUserID || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Date Received:</span> {version.dateReceived ? new Date(version.dateReceived).toLocaleDateString() : 'N/A'}
          </div>
          <div className="col-span-2">
            <span className="font-semibold">Description:</span> {version.docDescription || 'N/A'}
          </div>
        </div>
      );
    } else {
      return (
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-semibold">Property Name:</span> {version.propertyName || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">PAR No:</span> {version.parNo || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Status:</span> {version.status || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">End User:</span> {version.endUserID || 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Unit Cost:</span> ₱{version.unitCost ? parseFloat(version.unitCost).toLocaleString() : 'N/A'}
          </div>
          <div>
            <span className="font-semibold">Supplier:</span> {version.supplier || 'N/A'}
          </div>
        </div>
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red/10 rounded-lg">
              <FaHistory className="text-2xl text-red" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">Version History</h2>
              <p className="text-sm text-gray-600">
                {itemType === 'document' ? 'Document' : 'Property'} ID: {itemID}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 rounded-lg"
          >
            <FaTimes className="text-xl" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red"></div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {!loading && !error && versions.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <FaHistory className="text-5xl mx-auto mb-4 opacity-30" />
              <p className="text-lg">No version history available</p>
            </div>
          )}

          {!loading && !error && versions.length > 0 && (
            <div className="space-y-4">
              {versions.map((version, index) => (
                <div
                  key={version.versionID}
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow bg-white"
                >
                  {/* Version Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">
                        {getChangeTypeIcon(version.changeType)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-lg text-gray-800">Version {version.versionNumber}</span>
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${getChangeTypeBadge(version.changeType)}`}>
                            {version.changeType.replace('_', ' ')}
                          </span>
                          {index === 0 && (
                            <span className="px-2 py-1 rounded text-xs font-semibold bg-green-100 text-green-800">
                              CURRENT
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-600 mt-1">
                          <span className="flex items-center gap-1">
                            <FaUser className="text-xs" />
                            {version.changedByName || version.changedByUsername || 'System'}
                          </span>
                          <span className="flex items-center gap-1">
                            <FaClock className="text-xs" />
                            {formatDate(version.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedVersion(selectedVersion === version.versionID ? null : version.versionID)}
                      className="text-red hover:text-redHover text-sm font-medium transition-colors"
                    >
                      {selectedVersion === version.versionID ? 'Hide Details' : 'View Details'}
                    </button>
                  </div>

                  {/* Change Reason */}
                  {version.changeReason && (
                    <div className="mb-3 text-sm text-gray-700 bg-gray-50 p-3 rounded-lg border border-gray-200">
                      <span className="font-semibold">Reason:</span> {version.changeReason}
                    </div>
                  )}

                  {/* Expanded Details */}
                  {selectedVersion === version.versionID && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      {renderVersionDetails(version)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4 bg-gray-50">
          <button
            onClick={onClose}
            className="w-full px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
