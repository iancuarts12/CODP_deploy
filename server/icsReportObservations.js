/**
 * ICS Report Observations Generator
 * 
 * This module generates intelligent observations based on ICS (Inventory Custodian Slip) data
 * within the specified report parameters (date range, statuses, employee filter).
 * 
 * Observations focus on percentages, statistics, and actionable insights
 * for semi-expendable property items tracked via ICS.
 */

/**
 * Generate observations for ICS report
 * @param {Object} params - Report parameters
 * @param {number} params.totalICS - Total ICS items in filtered set
 * @param {Array} params.statusCounts - Status distribution [{status, count}]
 * @param {Array} params.icsItems - Full ICS item details
 * @param {string} params.startDate - Report start date (YYYY-MM-DD)
 * @param {string} params.endDate - Report end date (YYYY-MM-DD)
 * @param {Array} params.selectedStatuses - User-selected statuses filter
 * @param {string} params.employeeID - Selected employee ID (empty = all)
 * @returns {Array<string>} Array of observation strings
 */
export function generateICSObservations({
  totalICS,
  statusCounts,
  icsItems,
  startDate,
  endDate,
  selectedStatuses = [],
  employeeID = ''
}) {
  const observations = [];

  // Early return if no ICS items
  if (totalICS === 0) {
    observations.push('No ICS items found matching the selected criteria for this period.');
    return observations;
  }

  // === STATUS-BASED OBSERVATIONS ===
  const statusMap = statusCounts.reduce((acc, item) => {
    acc[item.status || 'Unknown'] = item.count;
    return acc;
  }, {});

  const serviceableCount = statusMap['Serviceable'] || 0;
  const unserviceableCount = statusMap['Unserviceable'] || 0;
  const forRepairCount = statusMap['For Repair'] || 0;
  const condemnedCount = statusMap['Condemned'] || 0;

  // === FOR REPAIR - LONG DURATION ANALYSIS ===
  if (forRepairCount > 0) {
    const forRepairItems = icsItems.filter(item => item.status === 'For Repair');
    
    // Find items in repair for over 30 days
    const longRepairItems = forRepairItems.filter(item => {
      const daysInStatus = item.daysInCurrentStatus || calculateDaysInStatus(item.createdAt);
      return daysInStatus > 30;
    });

    if (longRepairItems.length > 0) {
      const sortedRepairItems = longRepairItems.sort((a, b) => {
        const daysA = a.daysInCurrentStatus || calculateDaysInStatus(a.createdAt);
        const daysB = b.daysInCurrentStatus || calculateDaysInStatus(b.createdAt);
        return daysB - daysA;
      });
      const top5 = sortedRepairItems.slice(0, 5);
      const remaining = sortedRepairItems.length - 5;
      
      top5.forEach(item => {
        const daysInStatus = item.daysInCurrentStatus || calculateDaysInStatus(item.createdAt);
        const itemId = item.inventoryItemNumber || item.id;
        observations.push(
          `The "${item.propertyName}" (${itemId}) has been in For Repair status for over ${daysInStatus} days. Please check the item's condition and expedite repair or reassess status.`
        );
      });
      
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more item${remaining !== 1 ? 's' : ''} that has been in For Repair status for over 30 days. Please check their condition and expedite repair or reassess status.`
        );
      }
    }
  }

  // === UNSERVICEABLE - LONG DURATION ANALYSIS ===
  if (unserviceableCount > 0) {
    const unserviceableItems = icsItems.filter(item => item.status === 'Unserviceable');
    
    // Find items unserviceable for over 30 days
    const longUnserviceableItems = unserviceableItems.filter(item => {
      const daysInStatus = item.daysInCurrentStatus || calculateDaysInStatus(item.createdAt);
      return daysInStatus > 30;
    });

    if (longUnserviceableItems.length > 0) {
      const sortedUnserviceableItems = longUnserviceableItems.sort((a, b) => {
        const daysA = a.daysInCurrentStatus || calculateDaysInStatus(a.createdAt);
        const daysB = b.daysInCurrentStatus || calculateDaysInStatus(b.createdAt);
        return daysB - daysA;
      });
      const top5 = sortedUnserviceableItems.slice(0, 5);
      const remaining = sortedUnserviceableItems.length - 5;
      
      top5.forEach(item => {
        const daysInStatus = item.daysInCurrentStatus || calculateDaysInStatus(item.createdAt);
        const itemId = item.inventoryItemNumber || item.id;
        observations.push(
          `The "${item.propertyName}" (${itemId}) has been Unserviceable for ${daysInStatus} days. Consider condemning this item if it cannot be repaired or repurposed.`
        );
      });
      
      if (remaining > 0) {
        observations.push(
          `There are ${remaining} more item${remaining !== 1 ? 's' : ''} that has been Unserviceable for over 30 days. Consider condemning them if they cannot be repaired or repurposed.`
        );
      }
    }
  }

  // === UNSERVICEABLE ANALYSIS ===
  if (unserviceableCount > 0) {
    const unserviceablePercentage = ((unserviceableCount / totalICS) * 100).toFixed(1);
    
    // End user with most unserviceable items
    const userUnserviceableMap = analyzeEndUserByStatus(icsItems, 'Unserviceable');
    if (userUnserviceableMap.topUser && userUnserviceableMap.topCount >= 2) {
      const percentage = ((userUnserviceableMap.topCount / unserviceableCount) * 100).toFixed(0);
      observations.push(
        `End user "${userUnserviceableMap.topUser}" has ${userUnserviceableMap.topCount} Unserviceable ICS items (${percentage}% of all unserviceable), which may indicate heavy usage patterns or need for equipment upgrade.`
      );
    }
  }

  // === FOR REPAIR - END USER ANALYSIS ===
  if (forRepairCount > 0) {
    // End user with most for repair items
    const userRepairMap = analyzeEndUserByStatus(icsItems, 'For Repair');
    if (userRepairMap.topUser && userRepairMap.topCount >= 2) {
      const percentage = ((userRepairMap.topCount / forRepairCount) * 100).toFixed(0);
      observations.push(
        `End user "${userRepairMap.topUser}" has ${userRepairMap.topCount} ICS items requiring repair (${percentage}% of all repairs), suggesting need for user training or equipment assessment.`
      );
    }
  }

  // === ICS-SPECIFIC OBSERVATIONS ===
  const icsProblematicCount = unserviceableCount + forRepairCount;
  if (icsProblematicCount > 0) {
    const icsProblematicPercentage = ((icsProblematicCount / totalICS) * 100).toFixed(1);
    observations.push(
      `${icsProblematicPercentage}% (${icsProblematicCount} items) of ICS inventory are either Unserviceable or For Repair, requiring attention for inventory management.`
    );
  }

  // === COST ANALYSIS ===
  const costAnalysis = analyzeCostByStatus(icsItems);
  if (costAnalysis.observation) {
    observations.push(costAnalysis.observation);
  }

  // === HIGH-VALUE ITEMS ANALYSIS ===
  const highValueAnalysis = analyzeHighValueItems(icsItems);
  if (highValueAnalysis.observation) {
    observations.push(highValueAnalysis.observation);
  }

  // === QUANTITY ANALYSIS ===
  const quantityAnalysis = analyzeQuantityDistribution(icsItems);
  if (quantityAnalysis.observation) {
    observations.push(quantityAnalysis.observation);
  }

  // === USEFUL LIFE ANALYSIS ===
  const usefulLifeAnalysis = analyzeUsefulLife(icsItems);
  if (usefulLifeAnalysis.observation) {
    observations.push(usefulLifeAnalysis.observation);
  }

  // === ITEM TYPE CONCENTRATION ===
  const itemTypeAnalysis = analyzeItemTypeConcentration(icsItems);
  if (itemTypeAnalysis.observation) {
    observations.push(itemTypeAnalysis.observation);
  }

  // === END USER DISTRIBUTION ===
  const endUserAnalysis = analyzeEndUserDistribution(icsItems);
  if (endUserAnalysis.observation) {
    observations.push(endUserAnalysis.observation);
  }

  // === DATA QUALITY OBSERVATIONS ===
  return observations;
}

// === HELPER FUNCTIONS ===

/**
 * Calculate days since creation/last update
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
 * Analyze end user by specific status
 */
function analyzeEndUserByStatus(icsItems, targetStatus) {
  const statusItems = icsItems.filter(item => item.status === targetStatus);
  const userMap = {};
  
  statusItems.forEach(item => {
    const user = item.endUserName || 'Unassigned';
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
 * Analyze cost by status
 */
function analyzeCostByStatus(icsItems) {
  const unserviceableItems = icsItems.filter(item => item.status === 'Unserviceable');
  const forRepairItems = icsItems.filter(item => item.status === 'For Repair');
  
  const unserviceableCost = unserviceableItems.reduce((sum, item) => {
    const cost = parseFloat(item.totalCost || item.unitCost) || 0;
    return sum + cost;
  }, 0);
  
  const forRepairCost = forRepairItems.reduce((sum, item) => {
    const cost = parseFloat(item.totalCost || item.unitCost) || 0;
    return sum + cost;
  }, 0);
  
  const totalAtRiskCost = unserviceableCost + forRepairCost;
  
  if (totalAtRiskCost >= 10000) {
    return {
      observation: `ICS items in Unserviceable or For Repair status represent PHP ${totalAtRiskCost.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in asset value at risk, requiring immediate attention for cost recovery or replacement planning.`
    };
  }

  return { observation: null };
}

/**
 * Analyze high-value items
 */
function analyzeHighValueItems(icsItems) {
  const highValueThreshold = 5000;
  const highValueItems = icsItems.filter(item => {
    const cost = parseFloat(item.totalCost || item.unitCost) || 0;
    return cost >= highValueThreshold;
  });

  if (highValueItems.length >= 3) {
    const totalValue = highValueItems.reduce((sum, item) => {
      const cost = parseFloat(item.totalCost || item.unitCost) || 0;
      return sum + cost;
    }, 0);
    
    const percentage = ((highValueItems.length / icsItems.length) * 100).toFixed(1);
    
    // Check status of high-value items
    const problematicHighValue = highValueItems.filter(item => 
      item.status === 'Unserviceable' || item.status === 'For Repair'
    );
    
    if (problematicHighValue.length > 0) {
      const problematicValue = problematicHighValue.reduce((sum, item) => {
        const cost = parseFloat(item.totalCost || item.unitCost) || 0;
        return sum + cost;
      }, 0);
      
      return {
        observation: `${problematicHighValue.length} high-value ICS items (>=PHP ${highValueThreshold.toLocaleString()}) totaling PHP ${problematicValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} require attention due to Unserviceable or For Repair status.`
      };
    }
  }

  return { observation: null };
}

/**
 * Analyze quantity distribution
 */
function analyzeQuantityDistribution(icsItems) {
  const totalQuantity = icsItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const avgQuantity = (totalQuantity / icsItems.length).toFixed(1);
  
  // Find items with high quantities
  const highQuantityItems = icsItems.filter(item => (item.quantity || 1) >= 5);
  
  if (highQuantityItems.length > 0) {
    const highQuantityTotal = highQuantityItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const percentage = ((highQuantityTotal / totalQuantity) * 100).toFixed(0);
    
    return {
      observation: `${highQuantityItems.length} ICS entries have quantities of 5 or more units, accounting for ${percentage}% of total inventory volume (${highQuantityTotal} of ${totalQuantity} units).`
    };
  }

  return { observation: null };
}

/**
 * Analyze estimated useful life
 */
function analyzeUsefulLife(icsItems) {
  const itemsWithLife = icsItems.filter(item => item.estimatedUsefulLife && item.estimatedUsefulLife > 0);
  
  if (itemsWithLife.length === 0) return { observation: null };
  
  const avgLife = itemsWithLife.reduce((sum, item) => sum + item.estimatedUsefulLife, 0) / itemsWithLife.length;
  
  // Find items with long useful life (>5 years) that are problematic
  const longLifeProblematic = itemsWithLife.filter(item => 
    item.estimatedUsefulLife > 5 && (item.status === 'Unserviceable' || item.status === 'For Repair')
  );
  
  if (longLifeProblematic.length >= 2) {
    return {
      observation: `${longLifeProblematic.length} ICS items with estimated useful life over 5 years are currently Unserviceable or For Repair, suggesting premature failure or heavy usage.`
    };
  }

  return { observation: null };
}

/**
 * Analyze item type concentration
 */
function analyzeItemTypeConcentration(icsItems) {
  const typeMap = {};
  
  icsItems.forEach(item => {
    const type = item.propertyName || 'Unknown';
    typeMap[type] = (typeMap[type] || 0) + 1;
  });

  const entries = Object.entries(typeMap);
  if (entries.length === 0) return { observation: null };

  const [topType, topCount] = entries.reduce((max, [type, count]) =>
    count > max[1] ? [type, count] : max,
    ['', 0]
  );

  if (topCount >= 3) {
    const percentage = ((topCount / icsItems.length) * 100).toFixed(0);
    return {
      observation: `"${topType}" is the most common ICS item type with ${topCount} entries (${percentage}% of inventory), indicating concentration in this equipment category.`
    };
  }

  return { observation: null };
}

/**
 * Analyze end user distribution
 */
function analyzeEndUserDistribution(icsItems) {
  const userMap = {};
  
  icsItems.forEach(item => {
    const user = item.endUserName || 'Unassigned';
    userMap[user] = (userMap[user] || 0) + 1;
  });

  const entries = Object.entries(userMap);
  if (entries.length === 0) return { observation: null };

  const [topUser, topCount] = entries.reduce((max, [user, count]) =>
    count > max[1] ? [user, count] : max,
    ['', 0]
  );

  if (topCount >= 3) {
    const percentage = ((topCount / icsItems.length) * 100).toFixed(0);
    return {
      observation: `End user "${topUser}" holds the most ICS items with ${topCount} (${percentage}% of total).`
    };
  }

  return { observation: null };
}

export default generateICSObservations;
