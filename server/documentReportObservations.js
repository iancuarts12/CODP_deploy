/**
 * Document Report Observations Generator
 * 
 * This module generates intelligent observations based on document data
 * within the specified report parameters (date range, document types, statuses).
 * 
 * All observations respect the user's filter settings and only analyze
 * documents that match the selected criteria.
 */

/**
 * Generate observations for document report
 * @param {Object} params - Report parameters
 * @param {number} params.totalDocuments - Total documents in filtered set
 * @param {Array} params.statusCounts - Status distribution [{docStatus, count}]
 * @param {Array} params.typeCounts - Type distribution [{docType, count}]
 * @param {Array} params.typeStatusMatrix - Type×Status matrix [{docType, docStatus, count}]
 * @param {Array} params.documents - Full document details
 * @param {string} params.startDate - Report start date (YYYY-MM-DD)
 * @param {string} params.endDate - Report end date (YYYY-MM-DD)
 * @param {Array} params.selectedTypes - User-selected document types filter
 * @param {Array} params.selectedStatuses - User-selected statuses filter
 * @returns {Array<string>} Array of observation strings
 */
export function generateDocumentObservations({
  totalDocuments,
  statusCounts,
  typeCounts,
  typeStatusMatrix,
  documents,
  startDate,
  endDate,
  selectedTypes = [],
  selectedStatuses = []
}) {
  const observations = [];

  // Calculate date range in days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const rangeDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

  // Early return if no documents
  if (totalDocuments === 0) {
    observations.push('No documents found matching the selected criteria for this period.');
    return observations;
  }

  // === GENERAL OBSERVATIONS ===

  // 1. Document type distribution (only if multiple types in results)
  if (typeCounts.length > 1) {
    const topType = typeCounts[0];
    const percentage = ((topType.count / totalDocuments) * 100).toFixed(1);
    observations.push(
      `The "${formatDocumentType(topType.docType)}" document type represents ${percentage}% of all documents (${topType.count} of ${totalDocuments}).`
    );
  } else if (typeCounts.length === 1) {
    observations.push(
      `All ${totalDocuments} documents in this report are of type "${formatDocumentType(typeCounts[0].docType)}".`
    );
  }

  // 3. Most active upload period
  const uploadActivity = analyzeUploadActivity(documents, rangeDays);
  if (uploadActivity.observation) {
    observations.push(uploadActivity.observation);
  }

  // 4. Document edit frequency
  const editActivity = analyzeEditActivity(documents, rangeDays);
  if (editActivity.observation) {
    observations.push(editActivity.observation);
  }

  // === STATUS-BASED OBSERVATIONS ===

  const statusMap = statusCounts.reduce((acc, item) => {
    acc[item.docStatus || 'Unknown'] = item.count;
    return acc;
  }, {});

  const ongoingCount = statusMap['Ongoing'] || 0;
  const completedCount = statusMap['Completed'] || 0;
  const forArchivalCount = statusMap['For Archival'] || 0;
  const archivedCount = statusMap['Archived'] || 0;

  // 5. Dominant status analysis
  if (statusCounts.length > 0) {
    const dominantStatus = statusCounts.reduce((max, item) =>
      item.count > max.count ? item : max,
      { docStatus: 'Unknown', count: 0 }
    );

    if (dominantStatus.count > 0) {
      const percentage = ((dominantStatus.count / totalDocuments) * 100).toFixed(1);
      if (parseFloat(percentage) >= 50) {
        observations.push(
          `The majority of documents during this period (${percentage}%) fall under the "${dominantStatus.docStatus}" status, suggesting where most document activity is currently concentrated.`
        );
      }
    }
  }

  // 6. Ongoing documents analysis
  if (ongoingCount > 0) {
    const ongoingDocs = documents.filter(doc => doc.docStatus === 'Ongoing');
    
    // Find user with most ongoing documents
    const userOngoingMap = {};
    ongoingDocs.forEach(doc => {
      const user = doc.receivedBy || 'Unassigned';
      userOngoingMap[user] = (userOngoingMap[user] || 0) + 1;
    });
    
    const topUser = Object.entries(userOngoingMap).reduce((max, [user, count]) =>
      count > max.count ? { user, count } : max,
      { user: null, count: 0 }
    );

    if (topUser.user && topUser.count >= 2) {
      observations.push(
        `${topUser.user} has ${topUser.count} ongoing documents assigned, representing ${((topUser.count / ongoingCount) * 100).toFixed(0)}% of all ongoing work.`
      );
    }

    // Find document type with most ongoing documents
    const typeOngoingMap = {};
    ongoingDocs.forEach(doc => {
      const type = doc.docType || 'Unknown';
      typeOngoingMap[type] = (typeOngoingMap[type] || 0) + 1;
    });

    const topType = Object.entries(typeOngoingMap).reduce((max, [type, count]) =>
      count > max.count ? { type, count } : max,
      { type: null, count: 0 }
    );

    if (topType.type && topType.count >= 2 && Object.keys(typeOngoingMap).length > 1) {
      observations.push(
        `The "${formatDocumentType(topType.type)}" category currently represents the largest number of documents in Ongoing status with ${topType.count} document${topType.count !== 1 ? 's' : ''}.`
      );
    }

    // Long-running ongoing documents (>14 days)
    const longRunningDocs = ongoingDocs
      .filter(doc => doc.daysInCurrentStatus > 14)
      .sort((a, b) => b.daysInCurrentStatus - a.daysInCurrentStatus);

    if (longRunningDocs.length > 0) {
      const top5 = longRunningDocs.slice(0, 5);
      const remaining = longRunningDocs.length - 5;
      top5.forEach(doc => {
        observations.push(
          `Document "${doc.subjects}" (${doc.docID}) have been in Ongoing status for ${doc.daysInCurrentStatus} days; consider follow-up or status review.`
        );
      });
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more document${remaining !== 1 ? 's' : ''} that have been ongoing for more than 14 days; consider follow-up or status review.`
        );
      }
    }
  }

  // 7. Workflow bottleneck detection
  if (ongoingCount > completedCount * 1.5 && ongoingCount >= 3) {
    observations.push(
      `High proportion of Ongoing documents (${ongoingCount}) compared to Completed (${completedCount}) suggests potential workflow bottleneck or processing delays.`
    );
  }

  // 8. Completed documents analysis
  // (Removed quick completion observation)

  // 9. Archival observations
  if (forArchivalCount > 0) {
    // Check if any have been waiting too long (>60 days)
    const forArchivalDocs = documents.filter(doc => doc.docStatus === 'For Archival');
    const overdueArchival = forArchivalDocs
      .filter(doc => doc.daysInCurrentStatus > 60)
      .sort((a, b) => b.daysInCurrentStatus - a.daysInCurrentStatus);

    if (overdueArchival.length > 0) {
      const top5 = overdueArchival.slice(0, 5);
      const remaining = overdueArchival.length - 5;
      top5.forEach(doc => {
        observations.push(
          `Document "${doc.subjects}" (${formatDocumentType(doc.docType)}) have been awaiting archival for ${doc.daysInCurrentStatus} days; expedited review recommended.`
        );
      });
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more document${remaining !== 1 ? 's' : ''} that have been awaiting archival for more than 60 days; expedited review recommended.`
        );
      }
    }
  }

  // === TYPE-STATUS CROSS-ANALYSIS ===

  // 10. Type-specific status patterns
  if (typeStatusMatrix.length > 0 && typeCounts.length > 1) {
    const typeStatusMap = {};
    typeStatusMatrix.forEach(item => {
      if (!typeStatusMap[item.docType]) {
        typeStatusMap[item.docType] = [];
      }
      typeStatusMap[item.docType].push({ status: item.docStatus, count: item.count });
    });

    // Find interesting patterns
    Object.entries(typeStatusMap).forEach(([type, statuses]) => {
      const totalForType = statuses.reduce((sum, s) => sum + s.count, 0);
      const dominantStatus = statuses.reduce((max, item) =>
        item.count > max.count ? item : max,
        { status: 'Unknown', count: 0 }
      );

      if (dominantStatus.count >= 3 && totalForType >= 5) {
        const percentage = ((dominantStatus.count / totalForType) * 100).toFixed(0);
        observations.push(
          `${percentage}% (${dominantStatus.count}) of the (${totalForType}) "${formatDocumentType(type)}" documents are ${dominantStatus.status}, indicating typical processing pattern for this document class.`
        );
      }
    });
  }

  // === COMPLIANCE & RETENTION OBSERVATIONS ===

  // 13. Long-term storage alert (5+ years)
  const agingDocs = documents.filter(doc => doc.daysInStorage >= 1825);
  if (agingDocs.length > 0) {
    observations.push(
      `${agingDocs.length} document${agingDocs.length !== 1 ? 's exceed' : ' exceeds'} 5 years in storage; compliance validation and retention policy review recommended.`
    );
  }

  // 14. Highly edited documents (potential issues)
  const highlyEditedDocs = documents
    .filter(doc => doc.timesEdited >= 5)
    .sort((a, b) => b.timesEdited - a.timesEdited);

  if (highlyEditedDocs.length > 0) {
    highlyEditedDocs.forEach(doc => {
      observations.push(
        `Document "${doc.subjects}" (${doc.docID}) has been updated ${doc.timesEdited} times, indicating extensive revision activity or potential data quality concerns.`
      );
    });
  }

  return observations;
}

// === HELPER FUNCTIONS ===

/**
 * Format date range for display
 */
function formatDateRange(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return `${start.toLocaleDateString('en-US', options)} to ${end.toLocaleDateString('en-US', options)}`;
}

/**
 * Format document type for display
 */
function formatDocumentType(type) {
  if (!type) return 'Unknown';
  
  const typeMap = {
    'endorsement': 'Endorsement',
    'memorandum': 'Memorandum',
    'letters': 'Letters',
    'disposition': 'Disposition',
    'propertyDocument': 'Property Document',
    'request': 'Request',
    'report': 'Report',
    'certification': 'Certification',
    'others': 'Others'
  };
  
  return typeMap[type] || type.charAt(0).toUpperCase() + type.slice(1);
}

/**
 * Analyze upload activity patterns
 */
function analyzeUploadActivity(documents, rangeDays) {
  if (documents.length === 0) return { observation: null };

  // Group by date
  const dateMap = {};
  documents.forEach(doc => {
    const date = doc.dateReceived || doc.createdAt || doc.datePassed;
    if (!date) return;
    
    const dateKey = new Date(date).toISOString().split('T')[0];
    dateMap[dateKey] = (dateMap[dateKey] || 0) + 1;
  });

  const dates = Object.entries(dateMap);
  if (dates.length === 0) return { observation: null };

  // Find peak day
  const peakDay = dates.reduce((max, [date, count]) =>
    count > max.count ? { date, count } : max,
    { date: null, count: 0 }
  );

  if (peakDay.count >= 3) {
    const peakDate = new Date(peakDay.date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    return {
      observation: `Peak document activity occurred on ${peakDate} with ${peakDay.count} documents received, representing ${((peakDay.count / documents.length) * 100).toFixed(0)}% of total volume.`
    };
  }

  return { observation: null };
}

/**
 * Analyze edit activity patterns
 */
function analyzeEditActivity(documents, rangeDays) {
  const editedDocs = documents.filter(doc => doc.timesEdited > 0);
  
  if (editedDocs.length === 0) return { observation: null };

  const totalEdits = editedDocs.reduce((sum, doc) => sum + doc.timesEdited, 0);
  const avgEdits = (totalEdits / editedDocs.length).toFixed(1);

  if (editedDocs.length >= 3) {
    const percentage = ((editedDocs.length / documents.length) * 100).toFixed(0);
    return {
      observation: `${editedDocs.length} documents (${percentage}%) have been edited during this period, with an average of ${avgEdits} edits per document.`
    };
  }

  return { observation: null };
}

export default generateDocumentObservations;
