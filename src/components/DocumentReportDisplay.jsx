import React from "react";
import { IoDownload, IoClose, IoDocumentText } from "react-icons/io5";

export default function DocumentReportDisplay({ report, onDownloadPDF, isGeneratingPDF, onClear, onDownloadCSV, isGeneratingCSV }) {
  const { metadata, summary, observations, documents } = report;

  // Debug: Log the first document to see what fields are available
  if (documents && documents.length > 0) {
    console.log('First document in report:', documents[0]);
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatRole = (role) => {
    if (!role) return '';
    const roleMap = { superadmin: 'Super Admin', admin: 'Admin', documentManager: 'Document Manager', documentViewer: 'Document Viewer', propertyCustodian: 'Property Custodian', propertyViewer: 'Property Viewer' };
    return roleMap[role] || role.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-4 min-w-0 w-full">
      {/* Action Buttons at Top */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:gap-3 justify-end">
        <button
          onClick={onDownloadPDF}
          disabled={isGeneratingPDF}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-red text-white rounded-lg font-medium text-xs sm:text-sm shadow-md hover:shadow-lg hover:bg-redHover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all duration-200 overflow-hidden"
        >
          <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity duration-200"></div>
          <IoDownload className="text-base sm:text-lg relative z-10" />
          <span className="relative z-10">{isGeneratingPDF ? 'Generating PDF...' : 'Download PDF'}</span>
        </button>
        <button
          onClick={onDownloadCSV}
          disabled={isGeneratingCSV}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-red text-white rounded-lg font-medium text-xs sm:text-sm shadow-md hover:shadow-lg hover:bg-redHover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all duration-200 overflow-hidden"
        >
          <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity duration-200"></div>
          <IoDocumentText className="text-base sm:text-lg relative z-10" />
          <span className="relative z-10">{isGeneratingCSV ? 'Generating CSV...' : 'Download CSV'}</span>
        </button>
        <button
          onClick={onClear}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-white border-2 border-gray-300 text-gray-700 rounded-lg font-medium text-xs sm:text-sm shadow-sm hover:shadow-md hover:border-red-500 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-all duration-200"
        >
          <IoClose className="text-base sm:text-lg group-hover:rotate-90 transition-transform duration-200" />
          <span>Clear Report</span>
        </button>
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 min-w-0 overflow-hidden">
        {/* Header */}
        <div className="text-center border-b pb-4 sm:pb-6">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-main uppercase tracking-wide mb-2">
            Documents Report
          </h1>
          <p className="text-xs sm:text-sm text-secondary max-w-3xl mx-auto px-2">
            This Document Report presents a summary of documents processed by the {metadata.departmentName || 'EDPS Office'} during the selected period. 
          </p>
        </div>

        {/* Metadata */}
        <div className="bg-gray-50 rounded-lg p-3 sm:p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Date Covered</p>
              <p className="text-sm font-medium text-main">
                {formatDate(metadata.startDate)} - {formatDate(metadata.endDate)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Date Generated</p>
              <p className="text-sm font-medium text-main">{formatDateTime(metadata.generatedDate)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Generated By</p>
              <p className="text-sm font-medium text-main">
                {metadata.generatedBy} - {formatRole(metadata.userRole)}
              </p>
            </div>
          </div>
        </div>

        {/* Report Summary */}
        <div className="space-y-3 sm:space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
            Report Summary
          </h2>
          <div className="bg-mainTertiary/10 rounded-lg p-3 sm:p-4">
            <p className="text-sm sm:text-base text-main mb-3">
              During the selected reporting period, a total of <span className="font-bold text-red">{summary.total}</span> documents were recorded in the {metadata.departmentName || 'EDPS Office'} system.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
              <div className="bg-yellow rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-yellowDark">{summary.byStatus['Ongoing'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-yellowDark uppercase">Ongoing</p>
              </div>
              <div className="bg-green rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-greenDark">{summary.byStatus['Completed'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-greenDark uppercase">Completed</p>
              </div>
              <div className="bg-orange rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-orangeDark">{summary.byStatus['For Archival'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-orangeDark uppercase">For Archival</p>
              </div>
              <div className="bg-red rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-white">{summary.byStatus['Archived'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-white uppercase">Archived</p>
              </div>
            </div>
          </div>
        </div>

        {/* Observations */}
        <div className="space-y-3 sm:space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
            Observations
          </h2>
          <div className="bg-gray-50 rounded-lg p-3 sm:p-4">
            <ul className="space-y-2">
              {observations.map((observation, index) => (
                <li key={index} className="flex items-start">
                  <span className="text-red font-bold mr-2 flex-shrink-0">•</span>
                  <span className="text-xs sm:text-sm text-main">{observation}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Document Details Table */}
        <div className="space-y-3 sm:space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
            Document Details
          </h2>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
              <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-main">
                    <tr>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Doc ID
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Reference
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Subject
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Type
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Sender
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Received By
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Description
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Status
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Doc Date
                      </th>
                      <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                        Date Received
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {documents.map((doc, index) => (
                      <tr key={doc.docID} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs font-medium text-main">
                          {doc.docID}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                          {doc.referenCode || '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                          {doc.subjects || '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                          {doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                          {doc.nameSender || '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                          {doc.receivedBy || '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                          {doc.docDescription || '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap">
                          <span className={`px-2 sm:px-3 py-1 rounded-full text-[9px] sm:text-xs font-semibold uppercase ${
                            doc.docStatus === 'Ongoing' ? 'bg-yellow text-yellowDark' :
                            doc.docStatus === 'Completed' ? 'bg-green text-greenDark' :
                            doc.docStatus === 'For Archival' ? 'bg-orange text-orangeDark' :
                            doc.docStatus === 'Archived' ? 'bg-red text-redDark' :
                            'bg-gray-200 text-gray-800'
                          }`}>
                            {doc.docStatus || '—'}
                          </span>
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                          {doc.datePassed ? formatDate(doc.datePassed) : '—'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                          {doc.dateReceived ? formatDate(doc.dateReceived) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
