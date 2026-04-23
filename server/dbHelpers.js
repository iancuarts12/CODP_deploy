// Database Helper Functions for Restructured Database
// These helpers work with the new auto-increment ID structure

/**
 * Get user by auto-increment ID
 * @param {Pool} pool - MySQL connection pool
 * @param {number} id - User's auto-increment ID
 * @returns {Object|null} User object with employee info
 */
export const getUserById = async (pool, id) => {
  const [users] = await pool.query(
    `SELECT u.*, e.employeeID, e.firstName, e.lastName, e.position, e.contactNumber,
            CONCAT(e.firstName, ' ', e.lastName) as fullName
     FROM users u
     LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
     WHERE u.id = ?`,
    [id]
  );
  return users[0] || null;
};

/**
 * Get user by username
 * @param {Pool} pool - MySQL connection pool
 * @param {string} username - Username
 * @returns {Object|null} User object with employee info
 */
export const getUserByUsername = async (pool, username) => {
  const [users] = await pool.query(
    `SELECT u.*, e.employeeID, e.firstName, e.lastName, e.position, e.contactNumber,
            CONCAT(e.firstName, ' ', e.lastName) as fullName
     FROM users u
     LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
     WHERE u.username = ?`,
    [username]
  );
  return users[0] || null;
};

/**
 * Get employee by auto-increment ID
 * @param {Pool} pool - MySQL connection pool
 * @param {number} id - Employee's auto-increment ID
 * @returns {Object|null} Employee object
 */
export const getEmployeeById = async (pool, id) => {
  const [employees] = await pool.query(
    'SELECT * FROM employeemanagement WHERE id = ?',
    [id]
  );
  return employees[0] || null;
};

/**
 * Get employee by business employeeID (e.g., "01-2022-0555")
 * @param {Pool} pool - MySQL connection pool
 * @param {string} employeeID - Business employee ID
 * @returns {Object|null} Employee object
 */
export const getEmployeeByEmployeeID = async (pool, employeeID) => {
  const [employees] = await pool.query(
    'SELECT * FROM employeemanagement WHERE employeeID = ?',
    [employeeID]
  );
  return employees[0] || null;
};

/**
 * Get employee internal ID from full name
 * @param {Pool} pool - MySQL connection pool
 * @param {string} fullName - Full name (e.g., "John Doe")
 * @returns {number|null} Employee's internal ID
 */
export const getEmployeeIdByName = async (pool, fullName) => {
  const [employees] = await pool.query(
    'SELECT id FROM employeemanagement WHERE CONCAT(firstName, " ", lastName) = ?',
    [fullName]
  );
  return employees[0]?.id || null;
};

/**
 * Get all user permissions
 * @param {Pool} pool - MySQL connection pool
 * @param {number} userId - User's auto-increment ID
 * @returns {Array} Array of permission objects
 */
export const getUserPermissions = async (pool, userId) => {
  const [permissions] = await pool.query(
    `SELECT p.permissionKey, p.permissionName, p.module, up.isGranted
     FROM user_permissions up
     INNER JOIN permissions p ON up.permissionID = p.id
     WHERE up.userInternalID = ? AND up.isGranted = 1`,
    [userId]
  );
  return permissions;
};

/**
 * Check if user has a specific permission
 * @param {Pool} pool - MySQL connection pool
 * @param {number} userId - User's auto-increment ID
 * @param {string} permissionKey - Permission key (e.g., "document.add")
 * @returns {boolean} True if user has permission
 */
export const hasPermission = async (pool, userId, permissionKey) => {
  const [result] = await pool.query(
    `SELECT COUNT(*) as count FROM user_permissions up
     INNER JOIN permissions p ON up.permissionID = p.id
     WHERE up.userInternalID = ? AND p.permissionKey = ? AND up.isGranted = 1`,
    [userId, permissionKey]
  );
  return result[0].count > 0;
};

/**
 * Grant permission to user
 * @param {Pool} pool - MySQL connection pool
 * @param {number} userId - User's auto-increment ID
 * @param {string} permissionKey - Permission key
 * @returns {boolean} Success status
 */
export const grantPermission = async (pool, userId, permissionKey) => {
  try {
    // Get permission ID
    const [permissions] = await pool.query(
      'SELECT id FROM permissions WHERE permissionKey = ?',
      [permissionKey]
    );
    
    if (permissions.length === 0) {
      throw new Error(`Permission ${permissionKey} not found`);
    }
    
    const permissionId = permissions[0].id;
    
    // Insert or update user permission
    await pool.query(
      `INSERT INTO user_permissions (userInternalID, permissionID, isGranted)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE isGranted = 1`,
      [userId, permissionId]
    );
    
    return true;
  } catch (error) {
    console.error('Grant permission error:', error);
    return false;
  }
};

/**
 * Revoke permission from user
 * @param {Pool} pool - MySQL connection pool
 * @param {number} userId - User's auto-increment ID
 * @param {string} permissionKey - Permission key
 * @returns {boolean} Success status
 */
export const revokePermission = async (pool, userId, permissionKey) => {
  try {
    const [permissions] = await pool.query(
      'SELECT id FROM permissions WHERE permissionKey = ?',
      [permissionKey]
    );
    
    if (permissions.length === 0) {
      return false;
    }
    
    const permissionId = permissions[0].id;
    
    await pool.query(
      `UPDATE user_permissions SET isGranted = 0
       WHERE userInternalID = ? AND permissionID = ?`,
      [userId, permissionId]
    );
    
    return true;
  } catch (error) {
    console.error('Revoke permission error:', error);
    return false;
  }
};

/**
 * Get property by propertyID with employee info
 * @param {Pool} pool - MySQL connection pool
 * @param {string} propertyID - Property ID
 * @returns {Object|null} Property object with employee info
 */
export const getPropertyById = async (pool, propertyID) => {
  const [properties] = await pool.query(
    `SELECT p.*,
            e1.employeeID as endUserEmployeeID, 
            CONCAT(e1.firstName, ' ', e1.lastName) as endUserName,
            e2.employeeID as originalOwnerEmployeeID,
            CONCAT(e2.firstName, ' ', e2.lastName) as originalOwnerName
     FROM properties p
     LEFT JOIN employeemanagement e1 ON p.endEmployeeInternalID = e1.id
     LEFT JOIN employeemanagement e2 ON p.originalEmployeeOwnerID = e2.id
     WHERE p.propertyID = ?`,
    [propertyID]
  );
  return properties[0] || null;
};

/**
 * Get document by docID with user info
 * @param {Pool} pool - MySQL connection pool
 * @param {string} docID - Document ID
 * @returns {Object|null} Document object with user info
 */
export const getDocumentById = async (pool, docID) => {
  const [documents] = await pool.query(
    `SELECT d.*, 
            CONCAT(e.firstName, ' ', e.lastName) as receivedByName,
            e.firstName as receivedByFirstName,
            e.lastName as receivedByLastName
     FROM documents d
     LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
     WHERE d.docID = ?`,
    [docID]
  );
  return documents[0] || null;
};

/**
 * Log user action with new structure
 * @param {Pool} pool - MySQL connection pool
 * @param {number} userId - User's auto-increment ID
 * @param {string} action - Action type
 * @param {number} departmentId - Department ID (defaults to 1)
 * @param {object} references - Optional references to related entities (documentID, propertyID, etc.)
 * @returns {number|null} Log ID
 */
export const logUserAction = async (pool, userId, action, departmentId = 1, references = {}) => {
  try {
    const [result] = await pool.query(
      `INSERT INTO activitylog (userInternalID, departmentID, action, dateAndTime, documentID, propertyID, employeeID, reportID, supplyID, supplyIssuanceID, transferPropertyID)
       VALUES (?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, 
        departmentId, 
        action, 
        references.documentID || null,
        references.propertyID || null,
        references.employeeID || null,
        references.reportID || null,
        references.supplyID || null,
        references.supplyIssuanceID || null,
        references.transferPropertyID || null
      ]
    );
    return result.insertId;
  } catch (error) {
    console.error('Log action error:', error);
    return null;
  }
};

/**
 * Get department by code
 * @param {Pool} pool - MySQL connection pool
 * @param {string} departmentCode - Department code (e.g., "EDPS")
 * @returns {Object|null} Department object
 */
export const getDepartmentByCode = async (pool, departmentCode) => {
  const [departments] = await pool.query(
    'SELECT * FROM departments WHERE departmentCode = ?',
    [departmentCode]
  );
  return departments[0] || null;
};

/**
 * Get all active departments
 * @param {Pool} pool - MySQL connection pool
 * @returns {Array} Array of department objects
 */
export const getActiveDepartments = async (pool) => {
  const [departments] = await pool.query(
    'SELECT * FROM departments WHERE isActive = 1 ORDER BY departmentName'
  );
  return departments;
};
