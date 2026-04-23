/**
 * Property Report Observations Generator
 * 
 * This module generates intelligent observations based on property data
 * within the specified report parameters (date range, statuses, employee filter).
 * 
 * Observations focus on percentages, statistics, and actionable insights
 * rather than repeating summary information.
 * 
 * Separate analysis for ICS and PAR properties.
 */

/**
 * Generate observations for property report
 * @param {Object} params - Report parameters
 * @param {number} params.totalProperties - Total properties in filtered set
 * @param {Array} params.statusCounts - Status distribution [{status, count}]
 * @param {Array} params.properties - Full property details
 * @param {Array} params.icsProperties - ICS properties only
 * @param {Array} params.parProperties - PAR properties only
 * @param {string} params.startDate - Report start date (YYYY-MM-DD)
 * @param {string} params.endDate - Report end date (YYYY-MM-DD)
 * @param {Array} params.selectedStatuses - User-selected statuses filter
 * @param {string} params.employeeID - Selected employee ID (empty = all)
 * @returns {Array<string>} Array of observation strings
 */
export function generatePropertyObservations({
  totalProperties,
  statusCounts,
  properties,
  icsProperties,
  parProperties,
  startDate,
  endDate,
  selectedStatuses = [],
  employeeID = ''
}) {
  const observations = [];

  // Early return if no properties
  if (totalProperties === 0) {
    observations.push('No properties found matching the selected criteria for this period.');
    return observations;
  }

  // === ICS vs PAR DISTRIBUTION ===
  // (Distribution already shown in report summary, removed redundant observations)

  // === STATUS-BASED OBSERVATIONS ===
  const statusMap = statusCounts.reduce((acc, item) => {
    acc[item.status || 'Unknown'] = item.count;
    return acc;
  }, {});

  const serviceableCount = statusMap['Serviceable'] || 0;
  const unserviceableCount = statusMap['Unserviceable'] || 0;
  const forRepairCount = statusMap['For Repair'] || 0;
  const condemnedCount = statusMap['Condemned'] || 0;

  // Status percentages already shown in report summary, removed redundant observations

  const icsCount = icsProperties.length;
  const parCount = parProperties.length;

  // === FOR REPAIR - LONG DURATION ANALYSIS ===
  if (forRepairCount > 0) {
    const forRepairProps = properties.filter(p => p.status === 'For Repair');
    
    // Find properties in repair for over 30 days
    const longRepairProps = forRepairProps.filter(p => {
      const daysInStatus = p.daysInCurrentStatus || calculateDaysInStatus(p.updatedAt || p.createdAt);
      return daysInStatus > 30;
    });

    if (longRepairProps.length > 0) {
      const sortedRepairProps = longRepairProps.sort((a, b) => {
        const daysA = a.daysInCurrentStatus || calculateDaysInStatus(a.updatedAt || a.createdAt);
        const daysB = b.daysInCurrentStatus || calculateDaysInStatus(b.updatedAt || b.createdAt);
        return daysB - daysA;
      });
      const top5 = sortedRepairProps.slice(0, 5);
      const remaining = sortedRepairProps.length - 5;
      
      top5.forEach(prop => {
        const daysInStatus = prop.daysInCurrentStatus || calculateDaysInStatus(prop.updatedAt || prop.createdAt);
        const itemId = prop.propertyID || prop.id;
        observations.push(
          `The "${prop.propertyName}" (${itemId}) has been in For Repair status for over ${daysInStatus} days. Please check the property's condition and expedite repair or reassess status.`
        );
      });
      
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more propert${remaining !== 1 ? 'ies' : 'y'} that has been in For Repair status for over 30 days. Please check their condition and expedite repair or reassess status.`
        );
      }
    }

    // Removed redundant percentage observation (already in summary)
  }

  // === UNSERVICEABLE - LONG DURATION ANALYSIS ===
  if (unserviceableCount > 0) {
    const unserviceableProps = properties.filter(p => p.status === 'Unserviceable');
    
    // Find properties unserviceable for over 30 days
    const longUnserviceableProps = unserviceableProps.filter(p => {
      const daysInStatus = p.daysInCurrentStatus || calculateDaysInStatus(p.updatedAt || p.createdAt);
      return daysInStatus > 30;
    });

    if (longUnserviceableProps.length > 0) {
      const sortedUnserviceableProps = longUnserviceableProps.sort((a, b) => {
        const daysA = a.daysInCurrentStatus || calculateDaysInStatus(a.updatedAt || a.createdAt);
        const daysB = b.daysInCurrentStatus || calculateDaysInStatus(b.updatedAt || b.createdAt);
        return daysB - daysA;
      });
      const top5 = sortedUnserviceableProps.slice(0, 5);
      const remaining = sortedUnserviceableProps.length - 5;
      
      top5.forEach(prop => {
        const daysInStatus = prop.daysInCurrentStatus || calculateDaysInStatus(prop.updatedAt || prop.createdAt);
        const itemId = prop.propertyID || prop.id;
        const itemType = prop.propertyID ? 'property' : 'item';
        observations.push(
          `The "${prop.propertyName}" (${itemId}) has been Unserviceable for ${daysInStatus} days. Consider condemning this ${itemType} if it cannot be repaired or repurposed.`
        );
      });
      
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more propert${remaining !== 1 ? 'ies' : 'y'} that has been Unserviceable for over 30 days. Consider condemning them if they cannot be repaired or repurposed.`
        );
      }
    }
  }

  // === UNSERVICEABLE ANALYSIS ===
  if (unserviceableCount > 0) {
    // Removed redundant percentage observation (already in summary)

    // Supplier with most unserviceable properties
    const supplierUnserviceableMap = analyzeSupplierByStatus(properties, 'Unserviceable');
    if (supplierUnserviceableMap.topSupplier && supplierUnserviceableMap.topCount >= 2) {
      const percentage = ((supplierUnserviceableMap.topCount / unserviceableCount) * 100).toFixed(0);
      observations.push(
        `Supplier "${supplierUnserviceableMap.topSupplier}" has the highest number of Unserviceable properties with ${supplierUnserviceableMap.topCount} items (${percentage}% of all unserviceable), suggesting potential quality concerns.`
      );
    }

    // End user with most unserviceable properties
    const userUnserviceableMap = analyzeEndUserByStatus(properties, 'Unserviceable');
    if (userUnserviceableMap.topUser && userUnserviceableMap.topCount >= 2) {
      const percentage = ((userUnserviceableMap.topCount / unserviceableCount) * 100).toFixed(0);
      observations.push(
        `End user "${userUnserviceableMap.topUser}" has ${userUnserviceableMap.topCount} Unserviceable properties (${percentage}% of all unserviceable), which may indicate heavy usage patterns or need for equipment upgrade.`
      );
    }
  }

  // === FOR REPAIR - SUPPLIER AND END USER ANALYSIS ===
  if (forRepairCount > 0) {
    // Supplier with most for repair properties
    const supplierRepairMap = analyzeSupplierByStatus(properties, 'For Repair');
    if (supplierRepairMap.topSupplier && supplierRepairMap.topCount >= 2) {
      const percentage = ((supplierRepairMap.topCount / forRepairCount) * 100).toFixed(0);
      observations.push(
        `Supplier "${supplierRepairMap.topSupplier}" accounts for ${supplierRepairMap.topCount} properties in For Repair status (${percentage}% of all repairs), indicating potential reliability issues with their equipment.`
      );
    }

    // End user with most for repair properties
    const userRepairMap = analyzeEndUserByStatus(properties, 'For Repair');
    if (userRepairMap.topUser && userRepairMap.topCount >= 2) {
      const percentage = ((userRepairMap.topCount / forRepairCount) * 100).toFixed(0);
      observations.push(
        `End user "${userRepairMap.topUser}" has ${userRepairMap.topCount} properties requiring repair (${percentage}% of all repairs), suggesting need for user training or equipment assessment.`
      );
    }
  }

  // === CONDEMNED PROPERTIES ===
  // Removed redundant condemned observation (already in summary)

  // === ICS-SPECIFIC OBSERVATIONS ===
  if (icsCount > 0) {
    const icsStatusMap = analyzeStatusDistribution(icsProperties);
    const icsUnserviceable = icsStatusMap['Unserviceable'] || 0;
    const icsForRepair = icsStatusMap['For Repair'] || 0;
    
    const icsProblematicCount = icsUnserviceable + icsForRepair;
    if (icsProblematicCount > 0) {
      const icsProblematicPercentage = ((icsProblematicCount / icsCount) * 100).toFixed(1);
      observations.push(
        `Among ICS properties, ${icsProblematicPercentage}% (${icsProblematicCount} items) are either Unserviceable or For Repair, requiring attention for inventory management.`
      );
    }

    // ICS supplier analysis
    const icsSupplierIssues = analyzeSupplierIssues(icsProperties);
    if (icsSupplierIssues.observation) {
      observations.push(`ICS Analysis: ${icsSupplierIssues.observation}`);
    }
  }

  // === PAR-SPECIFIC OBSERVATIONS ===
  if (parCount > 0) {
    const parStatusMap = analyzeStatusDistribution(parProperties);
    const parUnserviceable = parStatusMap['Unserviceable'] || 0;
    const parForRepair = parStatusMap['For Repair'] || 0;
    
    const parProblematicCount = parUnserviceable + parForRepair;
    if (parProblematicCount > 0) {
      const parProblematicPercentage = ((parProblematicCount / parCount) * 100).toFixed(1);
      observations.push(
        `Among PAR properties, ${parProblematicPercentage}% (${parProblematicCount} items) are either Unserviceable or For Repair, indicating potential accountability concerns.`
      );
    }

    // PAR end user accountability
    const parUserIssues = analyzeEndUserIssues(parProperties);
    if (parUserIssues.observation) {
      observations.push(`${parUserIssues.observation}`);
    }
  }

  // === COST ANALYSIS ===
  const costAnalysis = analyzeCostByStatus(properties);
  if (costAnalysis.observation) {
    observations.push(costAnalysis.observation);
  }

  // === AGE AND DEPRECIATION ANALYSIS ===
  const ageAnalysis = analyzePropertyAge(properties);
  if (ageAnalysis.observation) {
    observations.push(ageAnalysis.observation);
  }

  // === ACQUISITION TRENDS ===
  const acquisitionAnalysis = analyzeAcquisitionTrends(properties, startDate, endDate);
  if (acquisitionAnalysis.observation) {
    observations.push(acquisitionAnalysis.observation);
  }

  // === DATA QUALITY OBSERVATIONS ===
  // Only check PAR properties for serial numbers (ICS items don't have serial numbers)
  const parOnlyProps = properties.filter(p => p.propertyID); // PAR items have propertyID
  if (parOnlyProps.length > 0) {
    const missingSerialNo = parOnlyProps.filter(p => !p.serialNo || (typeof p.serialNo === 'string' && p.serialNo.trim() === ''));
    if (missingSerialNo.length > 0) {
      const percentage = ((missingSerialNo.length / parOnlyProps.length) * 100).toFixed(1);
      observations.push(
        `${missingSerialNo.length} PAR properties (${percentage}%) are missing serial numbers, which may impact asset tracking and audit compliance.`
      );
    }

    const missingFiles = parOnlyProps.filter(p => !p.fileUpload);
    if (missingFiles.length > 0) {
      const percentage = ((missingFiles.length / parOnlyProps.length) * 100).toFixed(1);
      observations.push(
        `${missingFiles.length} PAR properties (${percentage}%) lack supporting documentation uploads, potentially affecting verification and compliance processes.`
      );
    }
  }

  // ICS-specific data quality checks
  const icsOnlyProps = properties.filter(p => !p.propertyID && p.id); // ICS items have id but not propertyID
  if (icsOnlyProps.length > 0) {
    const missingInventoryNo = icsOnlyProps.filter(p => !p.inventoryItemNumber || (typeof p.inventoryItemNumber === 'string' && p.inventoryItemNumber.trim() === ''));
    if (missingInventoryNo.length > 0) {
      const percentage = ((missingInventoryNo.length / icsOnlyProps.length) * 100).toFixed(1);
      observations.push(
        `${missingInventoryNo.length} ICS items (${percentage}%) are missing inventory item numbers, which may impact inventory tracking and control.`
      );
    }

    const missingDescriptions = icsOnlyProps.filter(p => !p.descriptions || (typeof p.descriptions === 'string' && p.descriptions.trim() === ''));
    if (missingDescriptions.length > 0) {
      const percentage = ((missingDescriptions.length / icsOnlyProps.length) * 100).toFixed(1);
      observations.push(
        `${missingDescriptions.length} ICS items (${percentage}%) lack detailed descriptions, potentially affecting item identification and inventory management.`
      );
    }
  }

  return observations;
}

// === HELPER FUNCTIONS ===

/**
 * Calculate days since last status change
 */
function calculateDaysInStatus(dateString) {
  if (!dateString) return 0;
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Analyze supplier by specific status (PAR properties only)
 */
function analyzeSupplierByStatus(properties, targetStatus) {
  // Filter to only PAR properties (have propertyID and supplier field)
  const parProps = properties.filter(p => p.propertyID);
  const statusProps = parProps.filter(p => p.status === targetStatus);
  const supplierMap = {};
  
  statusProps.forEach(prop => {
    const supplier = prop.supplier || 'Unknown Supplier';
    supplierMap[supplier] = (supplierMap[supplier] || 0) + 1;
  });

  const entries = Object.entries(supplierMap);
  if (entries.length === 0) return { topSupplier: null, topCount: 0 };

  const [topSupplier, topCount] = entries.reduce((max, [supplier, count]) =>
    count > max[1] ? [supplier, count] : max,
    ['', 0]
  );

  return { topSupplier, topCount };
}

/**
 * Analyze end user by specific status (PAR properties only)
 */
function analyzeEndUserByStatus(properties, targetStatus) {
  // Filter to only PAR properties (have propertyID and endUserName field)
  const parProps = properties.filter(p => p.propertyID);
  const statusProps = parProps.filter(p => p.status === targetStatus);
  const userMap = {};
  
  statusProps.forEach(prop => {
    const user = prop.endUserName || 'Unassigned';
    userMap[user] = (userMap[user] || 0) + 1;
  });

  const entries = Object.entries(userMap);
  if (entries.length === 0) return { topUser: null, topCount: 0 };

  const [topUser, topCount] = entries.reduce((max, [user, count]) =>
    count > max[1] ? [user, count] : max,
    ['', 0]
  );

  return { topUser, topCount };
}

/**
 * Analyze status distribution for a property subset
 */
function analyzeStatusDistribution(properties) {
  const statusMap = {};
  properties.forEach(prop => {
    const status = prop.status || 'Unknown';
    statusMap[status] = (statusMap[status] || 0) + 1;
  });
  return statusMap;
}

/**
 * Analyze supplier issues for ICS properties
 */
function analyzeSupplierIssues(icsProperties) {
  // ICS items don't have supplier field in the ICS table
  // This observation is not applicable for ICS items
  return { observation: null };
}

/**
 * Analyze end user issues for PAR properties
 */
function analyzeEndUserIssues(parProperties) {
  // Filter to only PAR properties (have propertyID and endUserName field)
  const parOnlyProps = parProperties.filter(p => p.propertyID);
  const problematicProps = parOnlyProps.filter(p => 
    p.status === 'Unserviceable' || p.status === 'For Repair'
  );

  if (problematicProps.length === 0) return { observation: null };

  const userMap = {};
  problematicProps.forEach(prop => {
    const user = prop.endUserName || 'Unassigned';
    userMap[user] = (userMap[user] || 0) + 1;
  });

  const entries = Object.entries(userMap);
  if (entries.length === 0) return { observation: null };

  const [topUser, topCount] = entries.reduce((max, [user, count]) =>
    count > max[1] ? [user, count] : max,
    ['', 0]
  );

  if (topCount >= 2) {
    return {
      observation: `End user "${topUser}" has ${topCount} PAR items with issues, suggesting need for equipment care training or replacement.`
    };
  }

  return { observation: null };
}

/**
 * Analyze cost by status
 */
function analyzeCostByStatus(properties) {
  // Only analyze PAR properties (have unitCost field)
  const parProps = properties.filter(p => p.propertyID);
  const unserviceableProps = parProps.filter(p => p.status === 'Unserviceable');
  const forRepairProps = parProps.filter(p => p.status === 'For Repair');
  
  const unserviceableCost = unserviceableProps.reduce((sum, p) => sum + (parseFloat(p.unitCost) || 0), 0);
  const forRepairCost = forRepairProps.reduce((sum, p) => sum + (parseFloat(p.unitCost) || 0), 0);
  
  const totalAtRiskCost = unserviceableCost + forRepairCost;
  
  if (totalAtRiskCost >= 50000) {
    return {
      observation: `PAR properties in Unserviceable or For Repair status represent PHP ${totalAtRiskCost.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in asset value at risk, requiring immediate attention for cost recovery or replacement planning.`
    };
  }

  return { observation: null };
}

/**
 * Analyze property age and depreciation (PAR properties only)
 */
function analyzePropertyAge(properties) {
  // Only analyze PAR properties (have dateAcquired field)
  const parProps = properties.filter(p => p.propertyID);
  if (parProps.length === 0) return { observation: null };

  const now = new Date();
  const oldProperties = parProps.filter(prop => {
    if (!prop.dateAcquired) return false;
    const acquired = new Date(prop.dateAcquired);
    const ageYears = (now - acquired) / (1000 * 60 * 60 * 24 * 365);
    return ageYears >= 5;
  });

  if (oldProperties.length >= 3) {
    const percentage = ((oldProperties.length / parProps.length) * 100).toFixed(1);
    return {
      observation: `${oldProperties.length} PAR properties (${percentage}%) are 5+ years old and may be approaching end of useful life, requiring depreciation review and replacement planning.`
    };
  }

  return { observation: null };
}

/**
 * Analyze acquisition trends (PAR properties only)
 */
function analyzeAcquisitionTrends(properties, startDate, endDate) {
  // Only analyze PAR properties (have dateAcquired field)
  const parProps = properties.filter(p => p.propertyID);
  if (parProps.length === 0) return { observation: null };

  const start = new Date(startDate);
  const end = new Date(endDate);
  
  const recentAcquisitions = parProps.filter(prop => {
    if (!prop.dateAcquired) return false;
    const acquired = new Date(prop.dateAcquired);
    return acquired >= start && acquired <= end;
  });

  if (recentAcquisitions.length >= 5) {
    const totalCost = recentAcquisitions.reduce((sum, p) => sum + (parseFloat(p.unitCost) || 0), 0);
    return {
      observation: `${recentAcquisitions.length} PAR properties were acquired during this period, totaling PHP ${totalCost.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in new asset investments.`
    };
  }

  return { observation: null };
}

export default generatePropertyObservations;
