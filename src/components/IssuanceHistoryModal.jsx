import React, { useState, useEffect } from "react";
import { API_BASE } from '../api/apiClient';

export default function IssuanceHistoryModal({ isOpen, onClose }) {
  const [issuanceHistory, setIssuanceHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchIssuanceHistory();
    }
  }, [isOpen]);

  const fetchIssuanceHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      console.log('Fetching issuance history...');
      const res = await fetch(`${API_BASE}/supply-issuance`);
      console.log('Response status:', res.status);
      if (!res.ok) throw new Error("Failed to fetch issuance history");
      const data = await res.json();
      console.log('Issuance history data:', data);
      setIssuanceHistory(data);
    } catch (err) {
      console.error("Error fetching issuance history:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-white rounded-lg shadow-2xl max-w-7xl w-11/12 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="bg-main text-white px-6 py-4">
            <h2 className="text-xl font-semibold uppercase tracking-wide">Supply Issuance History</h2>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-6 px-6">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : error ? (
            <div className="text-center py-8 text-red-600">{error}</div>
          ) : issuanceHistory.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No issuance history found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700 border-b-2 border-gray-300">Employee Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700 border-b-2 border-gray-300">Date</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700 border-b-2 border-gray-300">Supply Description</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700 border-b-2 border-gray-300">Category</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700 border-b-2 border-gray-300">Quantity</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700 border-b-2 border-gray-300">Unit</th>
                    <th className="px-4 py-3 text-center font-semibold text-gray-700 border-b-2 border-gray-300">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {issuanceHistory.map((record) => (
                    <tr key={record.issuanceID} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="px-4 py-3">{record.employeeName || 'N/A'}</td>
                      <td className="px-4 py-3">{formatDate(record.issuanceDate)}</td>
                      <td className="px-4 py-3">{record.supplyDescription}</td>
                      <td className="px-4 py-3">{record.category}</td>
                      <td className="px-4 py-3 text-right">{record.quantity}</td>
                      <td className="px-4 py-3">{record.unit}</td>
                      <td className="px-4 py-3 text-center">
                        {record.pdfPath ? (
                          <a
                            href={`${API_BASE}${record.pdfPath}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 underline font-medium"
                          >
                            View Receipt
                          </a>
                        ) : (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
