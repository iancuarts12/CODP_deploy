import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import pool from './db.js';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import versionRoutes from './versionRoutes.js';
import { generateDocumentObservations } from './documentReportObservations.js';
import { generatePARPdf } from './generatePAR.js';
import { generateICSPdf } from './generateICS.js';
import { generateTransferICSPdf } from './generateTransferICS.js';
import { generateSupplyPdf } from './generateSupply.js';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

console.log('===== ENVIRONMENT DEBUG =====');
console.log('.env file path:', path.join(__dirname, '.env'));
console.log('File exists:', fs.existsSync(path.join(__dirname, '.env')));
console.log('PORT from process.env:', process.env.PORT);
console.log('DB_HOST from process.env:', process.env.DB_HOST);
console.log('DB_NAME from process.env:', process.env.DB_NAME);
console.log('===== END DEBUG =====');

const app = express();
const PORT = process.env.PORT || 5001;
console.log('Using PORT:', PORT);
const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer });

// Setup storage directories
const storageDir = path.join(__dirname, '../storage/documents');
const propertiesStorageDir = path.join(__dirname, '../storage/properties');
const profilePicturesDir = path.join(__dirname, '../storage/profilePictures');
if (!fs.existsSync(storageDir)) {
  fs.mkdirSync(storageDir, { recursive: true });
}
if (!fs.existsSync(propertiesStorageDir)) {
  fs.mkdirSync(propertiesStorageDir, { recursive: true });
}
if (!fs.existsSync(profilePicturesDir)) {
  fs.mkdirSync(profilePicturesDir, { recursive: true });
}

// Store active WebSocket connections for log subscriptions
const logSubscribers = new Set();

// Middleware (increase limit for profile photo base64 uploads)
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use('/storage/documents', express.static(storageDir));
app.use('/storage/properties', express.static(propertiesStorageDir));
app.use('/storage/supplies', express.static(path.join(__dirname, '../storage/supplies')));
app.use('/storage/profilePictures', express.static(profilePicturesDir));

// Version history routes
app.use('/api/versions', versionRoutes);
console.log('✓ Version history routes loaded at /api/versions');

// Helper function to hash password
const hashPassword = async (password) => {
  return await bcrypt.hash(password, 10);
};

// Allowed Roles
const ALLOWED_ROLES = [
  'admin',
  'documentManager',
  'documentViewer',
  'propertyCustodian',
  'propertyViewer',
];

//For Document Generation
const generateDocID = (datePassed) => {
  const year = new Date(datePassed).getFullYear();
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }

  return `DOCU-${year}-${rand}`;
};

// Generate reference code based on document type
const generateReferenceCode = (docType) => {
  // Extract 4 capital letters from document type
  const typeUpper = docType.toUpperCase();
  let prefix = '';

  // Extract first 4 letters/consonants from document type
  const letters = typeUpper.replace(/[^A-Z]/g, '');
  if (letters.length >= 4) {
    prefix = letters.substring(0, 4);
  } else {
    // If less than 4 letters, pad with first letters repeated
    prefix = letters.padEnd(4, letters[0] || 'X');
  }

  // Generate 6 random characters (letters and numbers)
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }

  return `${prefix}-${suffix}`;
}

const generatePropertyID = () => {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }

  return `PROP-${year}-${rand}`;
};

//Multer config for uploading files
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, storageDir);
  },
  filename: (req, file, cb) => {
    // Create unique filename with timestamp
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${timestamp}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

const propertyStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, propertiesStorageDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${timestamp}${ext}`);
  }
});

const propertyUpload = multer({
  storage: propertyStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

// Multer config for profile pictures
const profilePictureStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profilePicturesDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const userID = req.params.userID || 'unknown';
    cb(null, `profile-${userID}-${timestamp}${ext}`);
  }
});

const profilePictureUpload = multer({
  storage: profilePictureStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit for profile pictures
  fileFilter: (req, file, cb) => {
    // Only accept image files
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed'));
  }
});

// Helper function to validate Philippine contact number (+63 followed by 10 digits)
const validateContactNumber = (contactNumber) => {
  const cleaned = contactNumber.replace(/^\+63/, '');
  const regex = /^\d{10}$/;
  return regex.test(cleaned);
};

// Helper function to format contact number
const formatContactNumber = (contactNumber) => {
  const cleaned = contactNumber.replace(/^\+63/, '');
  return `+63${cleaned}`;
};

// Helper function to capitalize names properly (Title Case)
const capitalizeName = (name) => {
  if (!name) return '';
  return name
    .trim()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

/* ============================================================
   PHOTO HELPERS — LONGBLOB ↔ base64 data URL conversion
   ============================================================ */
const dataUrlToBuffer = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const matches = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
  if (!matches) return null;
  const base64 = matches[2].replace(/\s/g, '');
  return Buffer.from(base64, 'base64');
};

const bufferToDataUrl = (buffer, mimeType = 'image/jpeg') => {
  if (!buffer) return null;
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  return `data:${mimeType};base64,${buf.toString('base64')}`;
};

// Logging helper
const logUserAction = async (userID, action, relatedIDs = {}) => {
  const resolvedUserID = parseInt(userID, 10);
  if (!resolvedUserID || isNaN(resolvedUserID)) {
    console.warn(`Invalid userID provided to logUserAction: ${userID}`);
    return;
  }
  
  try {
    const connection = await pool.getConnection();
    
    const [userCheck] = await connection.query('SELECT id, departmentID FROM users WHERE id = ?', [resolvedUserID]);
    if (userCheck.length === 0) {
      console.warn(`User ID ${resolvedUserID} not found in users table. Skipping log entry for action: ${action}`);
      connection.release();
      return;
    }
    
    const userDepartmentID = userCheck[0].departmentID;
    
    const fields = ['userInternalID', 'departmentID', 'action', 'dateAndTime'];
    const values = [resolvedUserID, userDepartmentID, action];
    const placeholders = ['?', '?', '?', 'NOW()'];
    
    if (relatedIDs.affectedUserID) { fields.push('affectedUserID'); values.push(relatedIDs.affectedUserID); placeholders.push('?'); }
    if (relatedIDs.documentID) { fields.push('documentID'); values.push(relatedIDs.documentID); placeholders.push('?'); }
    if (relatedIDs.propertyID) { fields.push('propertyID'); values.push(relatedIDs.propertyID); placeholders.push('?'); }
    if (relatedIDs.employeeID) { fields.push('employeeID'); values.push(relatedIDs.employeeID); placeholders.push('?'); }
    if (relatedIDs.employeeDepartmentID) { fields.push('employeeDepartmentID'); values.push(relatedIDs.employeeDepartmentID); placeholders.push('?'); }
    if (relatedIDs.supplyID) { fields.push('supplyID'); values.push(relatedIDs.supplyID); placeholders.push('?'); }
    if (relatedIDs.icsID) { fields.push('icsID'); values.push(relatedIDs.icsID); placeholders.push('?'); }
    
    const query = `INSERT INTO activitylog (${fields.join(', ')}) VALUES (${placeholders.join(', ')})`;
    const [result] = await connection.query(query, values);
    
    const [logs] = await connection.query('SELECT * FROM activitylog WHERE id = ?', [result.insertId]);
    
    connection.release();
    
    if (logs.length > 0) {
      const newLog = logs[0];
      const user = await getUserByID(resolvedUserID);
      if (user) {
        newLog.username = user.username;
        newLog.departmentID = user.departmentID;
      }
      broadcastNewLog(newLog);
    }
  } catch (err) {
    console.error('Log action error:', err.message);
    console.error('Action:', action, 'UserID:', resolvedUserID, 'RelatedIDs:', relatedIDs);
  }
};

// Helper to get user by ID
const getUserByID = async (userID) => {
  try {
    const connection = await pool.getConnection();
    const [users] = await connection.query('SELECT username FROM users WHERE id = ?', [userID]);  // Changed userID to id
    connection.release();
    return users.length > 0 ? users[0] : null;
  } catch (err) {
    console.error('Get user error:', err);
    return null;
  }
};

// ---------------------------------------------------------------------------
// Login endpoint
// ---------------------------------------------------------------------------
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const connection = await pool.getConnection();
    
    // Get user with department info
    const [users] = await connection.query(
      `SELECT u.*, d.departmentName, d.departmentCode 
       FROM users u
       LEFT JOIN departments d ON u.departmentID = d.id
       WHERE u.username = ?`,
      [username]
    );

    if (users.length === 0) {
      connection.release();
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    const rawStatus = user.userStatus ?? user.user_status ?? user.userstatus ?? '';
    const status = String(rawStatus).trim().toLowerCase();
    if (status === 'inactive' || status === 'deactivated') {
      connection.release();
      return res.status(401).json({ error: 'Account is deactivated. Contact an administrator.' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      connection.release();
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user needs to change password (temporary password or first login)
    const requirePasswordChange = user.requirePasswordChange === 1 || user.requirePasswordChange === true;
    const isFirstLogin = !user.lastLogin;

    if (requirePasswordChange || isFirstLogin) {
      connection.release();
      
      return res.json({
        success: true,
        requirePasswordChange: true,
        user: {
          userID: user.id,
          username: user.username,
          name: user.name,
          accessRole: user.accessRole,
          departmentID: user.departmentID,
          departmentName: user.departmentName,
          departmentCode: user.departmentCode
        },
        userID: user.id,
      });
    }

    const now = new Date();
    await connection.query(
      'UPDATE users SET lastLogin = ? WHERE id = ?',
      [now, user.id]
    );

    connection.release();

    const { passwordHash: _, ...userWithoutPassword } = user;
    // Handle photo: 
    // - If it's a buffer containing a string path, convert to string
    // - If it's a buffer containing binary data, convert to data URL
    // - If it's already a string, keep as is
    if (userWithoutPassword.photo) {
      if (Buffer.isBuffer(userWithoutPassword.photo)) {
        const photoString = userWithoutPassword.photo.toString('utf8');
        if (photoString.startsWith('/storage/')) {
          userWithoutPassword.photo = photoString;
        } else {
          userWithoutPassword.photo = bufferToDataUrl(userWithoutPassword.photo);
        }
      } else if (typeof userWithoutPassword.photo !== 'string') {
        userWithoutPassword.photo = String(userWithoutPassword.photo);
      }
    }

    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    await logUserAction(user.id, 'LOGIN', {});

    res.json({
      success: true,
      user: userWithoutPassword,
      userID: user.id,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get user profile by ID
// ---------------------------------------------------------------------------
app.get('/profile/:userID', async (req, res) => {
  try {
    const { userID } = req.params;

    const connection = await pool.getConnection();
    const [users] = await connection.query(
      `SELECT u.id as userID, u.username, u.accessRole, u.name, u.photo, u.lastLogin, u.departmentID,
              e.employeeID, e.position, e.firstName, e.lastName,
              d.departmentName, d.departmentCode
       FROM users u
       LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
       LEFT JOIN departments d ON u.departmentID = d.id
       WHERE u.id = ?`,
      [userID]
    );
    connection.release();

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const profile = users[0];

    // Construct full name from employee data if available, otherwise use users.name
    if (profile.firstName && profile.lastName) {
      profile.name = `${profile.firstName} ${profile.lastName}`.trim();
    } else if (profile.firstName) {
      profile.name = profile.firstName;
    } else if (profile.lastName) {
      profile.name = profile.lastName;
    }
    // If none of the above, profile.name already contains the value from users.name

    // Handle photo: 
    // - If it's a buffer (old BLOB format), convert to data URL
    // - If it's a string path (new format), keep as is
    // - If it's a Buffer object from VARCHAR column, convert to string
    if (profile.photo) {
      if (Buffer.isBuffer(profile.photo)) {
        // Check if buffer contains a string path (new VARCHAR format)
        const photoString = profile.photo.toString('utf8');
        if (photoString.startsWith('/storage/')) {
          profile.photo = photoString;
        } else {
          // Old BLOB format - convert to data URL
          profile.photo = bufferToDataUrl(profile.photo);
        }
      } else if (typeof profile.photo !== 'string') {
        // Handle any other non-string type
        const photoString = String(profile.photo);
        profile.photo = photoString;
      }
    }

    res.json(profile);
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all users with search functionality
// ---------------------------------------------------------------------------
app.get('/users', async (req, res) => {
  try {
    const { search } = req.query;
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    const connection = await pool.getConnection();

    let query = `
      SELECT u.id as userID, u.username, u.accessRole, u.name, u.photo, u.lastLogin, u.userStatus as accountStatus,
             e.employeeID, e.firstName, e.lastName, e.position, e.contactNumber, u.departmentID
      FROM users u
      LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
    `;

    const params = [];
    const conditions = [];

    // Admin pages show ALL departments (no filtering)
    // This is an admin page, so no department filtering

    if (search) {
      const terms = search.trim().split(/\s+/).filter(Boolean);
      if (terms.length > 0) {
        const searchConditions = terms.map(() =>
          '(u.username LIKE ? OR u.name LIKE ? OR u.employeeID LIKE ? OR e.firstName LIKE ? OR e.lastName LIKE ?)'
        ).join(' AND ');
        conditions.push(`(${searchConditions})`);
        terms.forEach((term) => {
          const p = `%${term}%`;
          params.push(p, p, p, p, p);
        });
      }
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    const [users] = await connection.query(query, params);
    connection.release();

    const mapped = users.map((u) => {
      let photo = u.photo;
      // Handle photo: 
      // - If it's a buffer containing a string path, convert to string
      // - If it's a buffer containing binary data, convert to data URL
      // - If it's already a string, keep as is
      if (photo) {
        if (Buffer.isBuffer(photo)) {
          const photoString = photo.toString('utf8');
          if (photoString.startsWith('/storage/')) {
            photo = photoString;
          } else {
            photo = bufferToDataUrl(photo);
          }
        } else if (typeof photo !== 'string') {
          photo = String(photo);
        }
      }
      return {
        ...u,
        photo,
      };
    });

    res.json(mapped);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all accounts
// ---------------------------------------------------------------------------
app.get('/accounts', async (req, res) => {
  try {
    const { search, departmentID } = req.query;
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    console.log('GET /accounts - Query params:', { search, departmentID });
    console.log('GET /accounts - Headers:', { userRole, userDepartmentID });
    
    const connection = await pool.getConnection();

    let query = `
      SELECT u.id as userID, u.username, u.accessRole, u.lastLogin, u.userStatus as accountStatus,
             e.employeeID, e.firstName, e.lastName, e.position, u.departmentID
      FROM users u
      LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
    `;

    const params = [];
    const conditions = [];

    // Department filtering - enforce user's department for non-superadmin
    let effectiveDepartmentID = departmentID;
    if (userRole !== 'superadmin' && userDepartmentID) {
      // Non-superadmin users can only see their own department
      effectiveDepartmentID = userDepartmentID;
      console.log('Non-superadmin user - enforcing departmentID:', effectiveDepartmentID);
    }
    
    if (effectiveDepartmentID) {
      console.log('Adding departmentID filter:', effectiveDepartmentID);
      conditions.push('u.departmentID = ?');
      params.push(effectiveDepartmentID);
    }

    if (search) {
      const terms = search.trim().split(/\s+/).filter(Boolean);
      if (terms.length > 0) {
        const searchConditions = terms.map(() =>
          '(u.username LIKE ? OR u.employeeID LIKE ? OR e.firstName LIKE ? OR e.lastName LIKE ? OR u.accessRole LIKE ? OR u.userStatus LIKE ?)'
        ).join(' AND ');
        conditions.push(`(${searchConditions})`);
        terms.forEach((term) => {
          const p = `%${term}%`;
          params.push(p, p, p, p, p, p);
        });
      }
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    console.log('Final query:', query);
    console.log('Query params:', params);

    const [rows] = await connection.query(query, params);
    connection.release();

    console.log('Found accounts:', rows.length);

    const accounts = rows.map((row) => {
      const status = row.accountStatus != null ? String(row.accountStatus).trim() : '';
      const isDeactivated = status === 'Inactive' || status === 'Deactivated';
      return {
        ...row,
        accountStatus: isDeactivated ? 'Deactivated' : 'Activated',
      };
    });

    res.json(accounts);
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all developers
// ---------------------------------------------------------------------------
app.get('/developers', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [developers] = await connection.query('SELECT * FROM developers');
    connection.release();
    res.json(developers);
  } catch (error) {
    console.error('Get developers error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Helper: check if fileUpload contains a valid file path (not PDF metadata or binary)
// Helper to get department name by ID
const getDepartmentName = async (departmentID) => {
  if (!departmentID) return '';
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT departmentName FROM departments WHERE id = ? LIMIT 1', [departmentID]);
    conn.release();
    return rows.length ? rows[0].departmentName : '';
  } catch { return ''; }
};

const isValidFilePath = (val) => {
  if (!val || typeof val !== 'string') return false;
  const v = val.trim();
  if (v.startsWith('%PDF') || v.startsWith('data:') || v.length > 500) return false;
  return v.includes('/') || v.match(/\.(pdf|docx)$/i);
};

const isValidPropertyFilePath = (val) => {
  if (!val || typeof val !== 'string') return false;
  const v = val.trim();
  if (v.startsWith('%PDF') || v.startsWith('data:') || v.length > 500) return false;
  return v.includes('/') || v.match(/\.(pdf|docx|png|jpg|jpeg|gif)$/i);
};

// ---------------------------------------------------------------------------
// Get all properties
// ---------------------------------------------------------------------------
app.get('/properties', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    const connection = await pool.getConnection();
    let properties = [];

    try {
      // Build query with department filtering
      let query = `SELECT p.*,
                e1.employeeID as endUserEmployeeID,
                CONCAT(e1.firstName, ' ', e1.lastName) as endUserName,
                e2.employeeID as originalOwnerEmployeeID,
                CONCAT(e2.firstName, ' ', e2.lastName) as originalOwnerName
         FROM properties p
         LEFT JOIN employeemanagement e1 ON p.endEmployeeInternalID = e1.id
         LEFT JOIN employeemanagement e2 ON p.originalEmployeeOwnerID = e2.id`;
      
      let params = [];
      
      // Superadmin sees all departments, others see only their department
      if (userRole !== 'superadmin' && userDepartmentID) {
        query += ' WHERE p.departmentID = ? AND p.propertyID NOT LIKE "%-v%"';
        params.push(userDepartmentID);
      } else {
        query += ' WHERE p.propertyID NOT LIKE "%-v%"';
      }
      
      query += ' ORDER BY p.createdAt DESC';
      
      [properties] = await connection.query(query, params);
    } catch (qErr) {
      if (qErr.message && qErr.message.includes("doesn't exist")) {
        connection.release();
        return res.status(500).json({
          error: 'Properties table does not exist. Please create it first.'
        });
      }
      // Fallback to dateAcquired if createdAt column doesn't exist yet
      try {
        let query = 'SELECT * FROM properties';
        let params = [];
        
        if (userRole !== 'superadmin' && userDepartmentID) {
          query += ' WHERE departmentID = ? AND propertyID NOT LIKE "%-v%"';
          params.push(userDepartmentID);
        } else {
          query += ' WHERE propertyID NOT LIKE "%-v%"';
        }
        
        query += ' ORDER BY createdAt DESC';
        [properties] = await connection.query(query, params);
      } catch (fallbackErr) {
        let query = 'SELECT * FROM properties';
        let params = [];
        
        if (userRole !== 'superadmin' && userDepartmentID) {
          query += ' WHERE departmentID = ? AND propertyID NOT LIKE "%-v%"';
          params.push(userDepartmentID);
        } else {
          query += ' WHERE propertyID NOT LIKE "%-v%"';
        }
        
        query += ' ORDER BY dateAcquired DESC';
        [properties] = await connection.query(query, params);
      }
    }

    connection.release();

    const mappedProperties = properties.map((property) => {
      const fileVal = property.fileUpload || property.filePath || property.fileName;
      const filePath = isValidPropertyFilePath(fileVal)
        ? (String(fileVal).startsWith('/') ? fileVal : `/storage/properties/${fileVal}`)
        : null;

      return {
        propertyID: property.propertyID,
        parNo: property.parNo,
        propertyName: property.propertyName,
        description: property.description,
        status: property.status,
        unit: property.unit || null,
        unitCost: property.unitCost,
        supplier: property.supplier,
        dateAcquired: property.dateAcquired,
        serialNo: property.serialNo,
        poNo: property.poNo,
        invoiceNo: property.invoiceNo,
        estUsageLife: property.estUsageLife,
        endUser: property.endUserName || property.endUserEmployeeID,  // Use name from JOIN
        endUserID: property.endUserName || property.endUserEmployeeID,  // Use name from JOIN
        originalOwner: property.originalOwnerName || property.endUserName,  // Use name from JOIN
        fileUpload: property.fileUpload,
        filePath,
        quantity: property.quantity ?? 1,
      };
    });

    res.json(mappedProperties);
  } catch (error) {
    console.error('Get properties error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Generate property ID
// ---------------------------------------------------------------------------
app.get('/properties/generate-id', async (req, res) => {
  try {
    res.json({ propertyID: generatePropertyID() });
  } catch (error) {
    console.error('Generate property ID error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Add new property
// ---------------------------------------------------------------------------
app.post('/properties', propertyUpload.single('file'), async (req, res) => {
  try {
    const {
      propertyID,
      parNo,
      propertyName,
      description,
      status,
      unitCost,
      unit,
      supplier,
      dateAcquired,
      serialNo,
      poNo,
      invoiceNo,
      estUsageLife,
      endUserID,
      endUserName,
      endUser,
      quantity,
    } = req.body;

    const userDepartmentID = req.headers['x-department-id'] || '1';

    const normalizedParNo = parNo || null;
    const normalizedDescription = description || null;
    const normalizedStatus = status || null;
    const normalizedUnitCost = unitCost || null;
    const normalizedUnit = unit || null;
    const normalizedSerialNo = serialNo || null;
    const normalizedPoNo = poNo ? String(poNo).trim() || null : null;
    const normalizedInvoiceNo = invoiceNo ? String(invoiceNo).trim() || null : null;
    const normalizedEstUsageLife = estUsageLife || null;
    const endUserNameValue = endUserName || endUser || endUserID || null;

    if (!propertyID || !normalizedParNo || !propertyName || !normalizedStatus || !normalizedUnit || !normalizedUnitCost || !supplier || !dateAcquired || !normalizedPoNo || !normalizedInvoiceNo || !normalizedEstUsageLife || !endUserNameValue) {
      return res.status(400).json({
        error: 'Missing required fields: propertyID, parNo, propertyName, status, unit, unitCost, supplier, dateAcquired, poNo, invoiceNo, estUsageLife, endUserID'
      });
    }

    const ICS_THRESHOLD = 50000;
    const parTotalCost = parseFloat(normalizedUnitCost) * (parseInt(quantity) || 1);
    if (parTotalCost < ICS_THRESHOLD) {
      return res.status(400).json({ error: `PAR requires a total cost (qty × unit cost) of ₱${ICS_THRESHOLD.toLocaleString()} or more.` });
    }

    const connection = await pool.getConnection();

    try {
      // Check if PAR NO. already exists (must be unique)
      const [existingParNo] = await connection.query(
        `SELECT propertyID, parNo FROM properties WHERE parNo = ? LIMIT 1`,
        [normalizedParNo]
      );
      
      if (existingParNo.length > 0) {
        connection.release();
        return res.status(400).json({ 
          error: `PAR NO. "${normalizedParNo}" already exists for property ${existingParNo[0].propertyID}. PAR numbers must be unique.` 
        });
      }
      
      // Convert employee name to internal ID
      let endEmployeeInternalID = null;
      let originalEmployeeOwnerID = null;
      let endUserFullName = endUserNameValue || '';
      let endUserPosition = '';
      
      if (endUserNameValue) {
        const [employees] = await connection.query(
          `SELECT id, firstName, lastName, position FROM employeemanagement 
           WHERE CONCAT(firstName, ' ', lastName) = ? OR employeeID = ?
           LIMIT 1`,
          [endUserNameValue, endUserNameValue]
        );
        
        if (employees.length > 0) {
          endEmployeeInternalID = employees[0].id;
          originalEmployeeOwnerID = employees[0].id;
          endUserFullName = `${employees[0].firstName} ${employees[0].lastName}`.trim();
          endUserPosition = employees[0].position || '';
        }
      }

      const uploadedFilePath = req.body.mergedFilePath || (req.file ? `/storage/properties/${req.file.filename}` : null);

      // If no file uploaded, auto-generate PAR PDF from template
      let autoGeneratedFilePath = null;
      if (!uploadedFilePath) {
        try {
          autoGeneratedFilePath = await generatePARPdf({
            quantity: parseInt(quantity) || 1,
            unit: normalizedUnit,
            description: normalizedDescription,
            propertyName,
            propertyID,
            dateAcquired,
            unitCost: normalizedUnitCost,
            poNo: normalizedPoNo,
            invoiceNo: normalizedInvoiceNo,
            supplier,
            employeePAR: endUserFullName,
            employeePosition: endUserPosition,
            PAR_parNO: normalizedParNo,
            PAR_userDepartment: await getDepartmentName(userDepartmentID),
          });
        } catch (parErr) {
          console.error('PAR PDF generation error:', parErr.message);
          // Non-fatal: continue saving property without file
        }
      }

      const effectiveFilePath = uploadedFilePath || autoGeneratedFilePath;

      let result;
      try {
        // Set originalEmployeeOwnerID = endEmployeeInternalID when creating property (first owner)
        [result] = await connection.query(
          `INSERT INTO properties (propertyID, departmentID, versionNumber, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, fileUpload, quantity, createdAt)
           VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            propertyID,
            userDepartmentID,
            normalizedParNo,
            propertyName,
            normalizedDescription,
            normalizedStatus,
            normalizedUnit,
            normalizedUnitCost,
            supplier,
            dateAcquired,
            normalizedSerialNo,
            normalizedPoNo,
            normalizedInvoiceNo,
            normalizedEstUsageLife,
            endEmployeeInternalID,
            originalEmployeeOwnerID,
            effectiveFilePath,
            parseInt(quantity) || 1,
          ]
        );
      } catch (colErr) {
        if (colErr.message && colErr.message.includes('fileUpload')) {
          [result] = await connection.query(
            `INSERT INTO properties (propertyID, departmentID, versionNumber, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, createdAt)
             VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
              propertyID,
              userDepartmentID,
              normalizedParNo,
              propertyName,
              normalizedDescription,
              normalizedStatus,
              normalizedUnit,
              normalizedUnitCost,
              supplier,
              dateAcquired,
              normalizedSerialNo,
              normalizedPoNo,
              normalizedInvoiceNo,
              normalizedEstUsageLife,
              endEmployeeInternalID,
              originalEmployeeOwnerID,
            ]
          );
        } else if (colErr.message && colErr.message.includes('versionNumber')) {
          // Fallback: if versionNumber column doesn't exist
          [result] = await connection.query(
            `INSERT INTO properties (propertyID, departmentID, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, fileUpload, createdAt)
             VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
              propertyID,
              normalizedParNo,
              propertyName,
              normalizedDescription,
              normalizedStatus,
              normalizedUnit,
              normalizedUnitCost,
              supplier,
              dateAcquired,
              normalizedSerialNo,
              normalizedPoNo,
              normalizedInvoiceNo,
              normalizedEstUsageLife,
              endEmployeeInternalID,
              originalEmployeeOwnerID,
              effectiveFilePath,
            ]
          );
        } else {
          throw colErr;
        }
      }

      const propertyInternalID = result.insertId;

      connection.release();

      // Log the action
      const actorUserID = req.headers['x-user-id'] || '';
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'CREATE_PROPERTY', { propertyID: propertyInternalID }, `Added PAR property "${propertyName}" (${propertyID})`);

      res.status(201).json({
        success: true,
        propertyID: propertyID,
        message: 'Property added successfully'
      });
    } catch (dbError) {
      connection.release();
      if (req.file) {
        fs.unlink(req.file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      }
      throw dbError;
    }
  } catch (error) {
    console.error('Add property error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all ICS records
// ---------------------------------------------------------------------------
app.get('/ics', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    const connection = await pool.getConnection();
    
    let query = `
      SELECT i.*,
        CONCAT(e.firstName, ' ', e.lastName) as endUser,
        e.position as endUserPosition,
        e.departmentID as endUserDepartmentID
      FROM ics i
      LEFT JOIN employeemanagement e ON i.endUserInternalID = e.id
      WHERE i.icsID NOT REGEXP '-v[0-9]+$' AND i.icsID NOT LIKE '%.%'
    `;
    
    const params = [];
    
    // Filter by department for non-superadmin users
    if (userRole !== 'superadmin' && userDepartmentID) {
      query += ' AND e.departmentID = ?';
      params.push(userDepartmentID);
    }
    
    query += ' ORDER BY i.id DESC';
    
    const [rows] = await connection.query(query, params);
    connection.release();

    const mapped = rows.map((r) => {
      const raw = r.filetype;
      const filePath = isValidPropertyFilePath(raw)
        ? (String(raw).startsWith('/') ? raw : `/storage/properties/${raw}`)
        : null;
      return { ...r, filetype: filePath, filePath };
    });

    res.json(mapped);
  } catch (error) {
    console.error('Get ICS error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Add ICS record (standalone)
// ---------------------------------------------------------------------------
app.post('/ics', propertyUpload.single('file'), async (req, res) => {
  try {
    const { quantity, unit, unitCost, descriptions, inventoryItemNumber, estimatedUsefulLife, propertyName, status, endUserID } = req.body;
    const single = (v) => Array.isArray(v) ? v[0] : v;
    const safePropertyName = single(propertyName);
    const safeStatus = single(status);
    const safeEndUserID = single(endUserID);

    if (!quantity || !unit || !unitCost || !descriptions || !inventoryItemNumber || !estimatedUsefulLife) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const ICS_THRESHOLD = 50000;
    const totalCostCheck = parseFloat(unitCost) * (parseInt(quantity) || 1);
    if (totalCostCheck >= ICS_THRESHOLD) {
      return res.status(400).json({ error: `ICS requires a total cost (qty × unit cost) below ₱${ICS_THRESHOLD.toLocaleString()}. Use PAR for ₱${ICS_THRESHOLD.toLocaleString()} or more.` });
    }

    const connection = await pool.getConnection();
    try {
      // Resolve end user name + position from endUserID (form body) or x-user-id header
      let employeeICS = '';
      let employeePositionICS = '';
      let endUserInternalID = null;
      const endUserLookup = safeEndUserID || req.headers['x-user-id'] || '';
      if (endUserLookup) {
        const [emps] = await connection.query(
          `SELECT id, firstName, lastName, position FROM employeemanagement
           WHERE id = ? OR employeeID = ? OR CONCAT(firstName, ' ', lastName) = ?
           LIMIT 1`,
          [endUserLookup, endUserLookup, endUserLookup]
        );
        if (emps.length > 0) {
          endUserInternalID = emps[0].id;
          employeeICS = `${emps[0].firstName} ${emps[0].lastName}`.trim();
          employeePositionICS = emps[0].position || '';
        }
      }
      const dateICS = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

      // Generate ICS PDF if no file uploaded
      let filePath = req.body.mergedFilePath || (req.file ? `/storage/properties/${req.file.filename}` : null);
      if (!filePath) {
        try {
          filePath = await generateICSPdf({
            quantity: parseInt(quantity),
            unit,
            unitCost,
            description: descriptions,
            inventoryItemNumber,
            estimatedUsefulLife: parseInt(estimatedUsefulLife),
            employeeICS,
            employeePositionICS,
            dateICS,
          });
        } catch (pdfErr) {
          console.error('ICS PDF generation error:', pdfErr.message);
        }
      }

      // Generate a unique icsID
      const icsIDBase = `ICS-${new Date().getFullYear()}-${Math.random().toString(36).substring(2,8).toUpperCase()}`;

      await connection.query(
        `INSERT INTO ics (icsID, versionNumber, propertyName, status, endUserInternalID, quantity, unit, unitCost, totalCost, descriptions, inventoryItemNumber, estimatedUsefulLife, filetype, createdAt, updatedAt)
         VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [icsIDBase, safePropertyName || null, safeStatus || 'Serviceable', endUserInternalID, parseInt(quantity), unit, parseFloat(unitCost), parseFloat(unitCost) * parseInt(quantity), descriptions, inventoryItemNumber, parseInt(estimatedUsefulLife), filePath]
      );

      const icsInternalID = (await connection.query('SELECT LAST_INSERT_ID() as id'))[0][0].id;
      connection.release();
      const actorUserID = req.headers['x-user-id'] || '';
      await logUserAction(actorUserID, 'CREATE_ICS', { icsID: icsInternalID }, `Added ICS record for "${safePropertyName || descriptions}"`);

      res.status(201).json({ success: true, message: 'ICS record added successfully', icsID: icsIDBase, filePath });
    } catch (dbErr) {
      connection.release();
      throw dbErr;
    }
  } catch (error) {
    console.error('Add ICS error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// UPDATE ics record
// ---------------------------------------------------------------------------
app.put('/ics/:id', propertyUpload.single('file'), async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, unit, unitCost, descriptions, inventoryItemNumber, estimatedUsefulLife, propertyName, status } = req.body;

    console.log('ICS Update Request:', { id, body: req.body });

    if (!quantity || !unit || !unitCost || !descriptions || !inventoryItemNumber || !estimatedUsefulLife) {
      console.log('Validation failed:', { quantity, unit, unitCost, descriptions, inventoryItemNumber, estimatedUsefulLife });
      return res.status(400).json({ error: 'All fields are required' });
    }

    const connection = await pool.getConnection();
    try {
      // Get the current ICS record
      const [existingRows] = await connection.query('SELECT * FROM ics WHERE id = ?', [parseInt(id)]);
      
      if (existingRows.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'ICS not found' });
      }

      const existingICS = existingRows[0];
      const existingFile = existingICS.filetype || null;
      
      // Get current version number from the ICS
      const baseIcsID = (existingICS.icsID || `ICS-${existingICS.id}`).includes('-v') 
        ? (existingICS.icsID || `ICS-${existingICS.id}`).split('-v')[0] 
        : (existingICS.icsID || `ICS-${existingICS.id}`).split('.')[0];
      
      const currentVersionNumber = existingICS.versionNumber || 1;
      const nextVersionNumber = currentVersionNumber + 1;
      
      // Store the current state as version history (before updating)
      const versionHistoryIcsID = `${baseIcsID}-v${currentVersionNumber}`;
      
      // Insert the current ICS state as a version history record preserving original timestamp
      await connection.query(
        `INSERT INTO ics (icsID, versionNumber, propertyName, status, endUserInternalID, quantity, unit, unitCost, totalCost, descriptions, inventoryItemNumber, estimatedUsefulLife, filetype, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          versionHistoryIcsID,
          currentVersionNumber,
          existingICS.propertyName,
          existingICS.status,
          existingICS.endUserInternalID,
          existingICS.quantity,
          existingICS.unit,
          existingICS.unitCost,
          existingICS.totalCost,
          existingICS.descriptions,
          existingICS.inventoryItemNumber,
          existingICS.estimatedUsefulLife,
          existingICS.filetype,
          existingICS.createdAt
        ]
      );

      // Only update file if a new one was uploaded; otherwise check fileMode
      let filePath = existingFile;
      if (req.body.mergedFilePath) {
        filePath = req.body.mergedFilePath;
      } else if (req.file) {
        filePath = `/storage/properties/${req.file.filename}`;
      } else if (req.body.overwriteFile === 'true') {
        // Overwrite mode: re-generate ICS PDF from updated form data
        try {
          let employeeICS = '', employeePositionICS = '';
          if (existingICS.endUserInternalID) {
            const [empRows] = await connection.query(
              'SELECT firstName, lastName, position FROM employeemanagement WHERE id = ? LIMIT 1',
              [existingICS.endUserInternalID]
            );
            if (empRows.length) {
              employeeICS = `${empRows[0].firstName} ${empRows[0].lastName}`.trim();
              employeePositionICS = empRows[0].position || '';
            }
          }
          const dateICS = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
          filePath = await generateICSPdf({
            quantity: parseInt(quantity),
            unit,
            unitCost,
            description: descriptions,
            inventoryItemNumber,
            estimatedUsefulLife: parseInt(estimatedUsefulLife),
            employeeICS,
            employeePositionICS,
            dateICS,
          });
        } catch (pdfErr) {
          console.error('ICS PDF regeneration error:', pdfErr.message);
        }
      }
      // else: keep mode — filePath stays as existingFile

      // Update the main ICS record in place (same icsID, no suffix) with new timestamp
      const totalCost = parseFloat(unitCost) * parseInt(quantity);
      await connection.query(
        `UPDATE ics SET 
         versionNumber = ?, propertyName = ?, status = ?, quantity = ?, unit = ?, 
         unitCost = ?, totalCost = ?, descriptions = ?, inventoryItemNumber = ?, 
         estimatedUsefulLife = ?, filetype = ?, createdAt = NOW(), updatedAt = NOW()
         WHERE id = ?`,
        [
          nextVersionNumber,
          propertyName || null,
          status || 'Serviceable',
          parseInt(quantity),
          unit,
          parseFloat(unitCost),
          totalCost,
          descriptions,
          inventoryItemNumber,
          parseInt(estimatedUsefulLife),
          filePath,
          parseInt(id)
        ]
      );

      console.log('ICS updated successfully with version history');
      
      connection.release();

      const actorUserID = req.headers['x-user-id'] || '';
      await logUserAction(actorUserID, 'UPDATE_ICS', { icsID: parseInt(id) }, `Updated ICS "${propertyName || descriptions}"`);

      res.json({ success: true, message: 'ICS record updated successfully' });
    } catch (dbErr) {
      console.error('Database error:', dbErr);
      connection.release();
      throw dbErr;
    }
  } catch (error) {
    console.error('UPDATE ics error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Delete ICS record
// ---------------------------------------------------------------------------
app.delete('/ics/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [icsRows] = await connection.query('SELECT propertyName, descriptions FROM ics WHERE id = ?', [parseInt(id)]);
    const icsName = icsRows[0]?.propertyName || icsRows[0]?.descriptions || `ICS #${id}`;
    await connection.query('DELETE FROM ics WHERE id = ?', [parseInt(id)]);
    connection.release();

    const actorUserID = req.headers['x-user-id'] || '';
    await logUserAction(actorUserID, 'DELETE_ICS', { icsID: parseInt(id) }, `Deleted ICS "${icsName}"`);

    res.json({ success: true, message: 'ICS record deleted successfully' });
  } catch (error) {
    console.error('Delete ICS error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Condemn ICS record
// ---------------------------------------------------------------------------
app.put('/ics/:id/condemn', async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [icsRows] = await connection.query('SELECT propertyName, descriptions FROM ics WHERE id = ?', [parseInt(id)]);
    const icsName = icsRows[0]?.propertyName || icsRows[0]?.descriptions || `ICS #${id}`;
    await connection.query(`UPDATE ics SET status = 'Condemned', updatedAt = NOW() WHERE id = ?`, [parseInt(id)]);
    connection.release();
    const actorUserID = req.headers['x-user-id'] || '';
    await logUserAction(actorUserID, 'CONDEMN_ICS', { icsID: parseInt(id) }, `Condemned ICS "${icsName}"`);
    res.json({ success: true, message: 'ICS record condemned' });
  } catch (error) {
    console.error('Condemn ICS error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Transfer ICS record to new end user
// ---------------------------------------------------------------------------
app.put('/ics/:id/transfer', async (req, res) => {
  try {
    const { id } = req.params;
    const { receiverName, transferDate, currentEndUser } = req.body;
    const actorUserID = req.headers['x-user-id'] || '';

    if (!receiverName) return res.status(400).json({ error: 'Receiver name is required' });

    const connection = await pool.getConnection();
    try {
      // Get current ICS record
      const [rows] = await connection.query('SELECT * FROM ics WHERE id = ?', [parseInt(id)]);
      if (!rows.length) { connection.release(); return res.status(404).json({ error: 'ICS record not found' }); }
      const ics = rows[0];

      // Get sender (current end user) — from endUserInternalID or from body fallback
      let senderName = '', senderPosition = '', senderInternalID = ics.endUserInternalID || null;
      if (senderInternalID) {
        const [senders] = await connection.query(
          'SELECT firstName, lastName, position FROM employeemanagement WHERE id = ? LIMIT 1',
          [senderInternalID]
        );
        if (senders.length) {
          senderName = `${senders[0].firstName} ${senders[0].lastName}`.trim();
          senderPosition = senders[0].position || '';
        }
      } else if (currentEndUser) {
        // Fallback: look up by name from the frontend
        const [senders] = await connection.query(
          `SELECT id, firstName, lastName, position FROM employeemanagement
           WHERE CONCAT(firstName, ' ', lastName) = ? LIMIT 1`,
          [currentEndUser]
        );
        if (senders.length) {
          senderInternalID = senders[0].id;
          senderName = `${senders[0].firstName} ${senders[0].lastName}`.trim();
          senderPosition = senders[0].position || '';
        } else {
          senderName = currentEndUser; // use the name as-is if not found
        }
      }

      // Get receiver employee
      let receiverInternalID = null, receiverPosition = '';
      const [receivers] = await connection.query(
        `SELECT id, firstName, lastName, position FROM employeemanagement
         WHERE CONCAT(firstName, ' ', lastName) = ? OR employeeID = ? LIMIT 1`,
        [receiverName, receiverName]
      );
      if (receivers.length) {
        receiverInternalID = receivers[0].id;
        receiverPosition = receivers[0].position || '';
      }

      // Block transfer to same end user
      if (receiverInternalID && receiverInternalID === ics.endUserInternalID) {
        connection.release();
        return res.status(400).json({ error: 'Cannot transfer to the same end user' });
      }

      // Generate transfer PDF
      let transferFilePath = null;
      try {
        transferFilePath = await generateTransferICSPdf({
          quantity: ics.quantity,
          unit: ics.unit,
          unitCost: ics.unitCost,
          descriptions: ics.descriptions,
          inventoryItemNumber: ics.inventoryItemNumber,
          estimatedUsefulLife: ics.estimatedUsefulLife,
          senderName,
          senderPosition,
          receiverName,
          receiverPosition,
          transferDate: transferDate || new Date().toISOString().split('T')[0],
        });
      } catch (pdfErr) {
        console.error('Transfer ICS PDF error:', pdfErr.message);
      }

      // Save transfer record (store original filePath so v1 is preserved in history)
      await connection.query(
        `INSERT INTO ics_transfer (icsID, originalFilePath, senderEmployeeID, receiverEmployeeID, transferDate, transferFilePath)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [parseInt(id), ics.filetype || null, senderInternalID || null, receiverInternalID, transferDate || new Date().toISOString().split('T')[0], transferFilePath]
      );

      // Get current version number from the ICS
      const baseIcsID = (ics.icsID || `ICS-${ics.id}`).includes('-v') 
        ? (ics.icsID || `ICS-${ics.id}`).split('-v')[0] 
        : (ics.icsID || `ICS-${ics.id}`).split('.')[0];
      
      const currentVersionNumber = ics.versionNumber || 1;
      const nextVersionNumber = currentVersionNumber + 1;
      
      // Store the current state as version history (before updating)
      const versionHistoryIcsID = `${baseIcsID}-v${currentVersionNumber}`;
      
      // Insert the current ICS state as a version history record preserving original timestamp
      await connection.query(
        `INSERT INTO ics (icsID, versionNumber, propertyName, status, endUserInternalID, quantity, unit, unitCost, totalCost, descriptions, inventoryItemNumber, estimatedUsefulLife, filetype, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          versionHistoryIcsID,
          currentVersionNumber,
          ics.propertyName,
          ics.status,
          ics.endUserInternalID,
          ics.quantity,
          ics.unit,
          ics.unitCost,
          ics.totalCost,
          ics.descriptions,
          ics.inventoryItemNumber,
          ics.estimatedUsefulLife,
          ics.filetype,
          ics.createdAt
        ]
      );

      // Update the main ICS record in place (same icsID, no suffix) with new timestamp
      await connection.query(
        `UPDATE ics SET 
         versionNumber = ?, endUserInternalID = ?, filetype = ?, createdAt = NOW(), updatedAt = NOW()
         WHERE id = ?`,
        [nextVersionNumber, receiverInternalID, transferFilePath, parseInt(id)]
      );

      connection.release();
      await logUserAction(actorUserID, 'TRANSFER_ICS', { icsID: parseInt(id), employeeID: receiverInternalID }, `Transferred "${ics.propertyName || ics.descriptions || ics.icsID}" to ${receiverName}`);
      res.json({ success: true, message: 'ICS transferred successfully', transferFilePath, icsID: ics.icsID });
    } catch (dbErr) {
      connection.release();
      throw dbErr;
    }
  } catch (error) {
    console.error('Transfer ICS error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get ICS version/transfer history
// ---------------------------------------------------------------------------
app.get('/ics/:id/history', async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();

    // Get the ICS record to find its base icsID
    const [icsRows] = await connection.query('SELECT * FROM ics WHERE id = ?', [parseInt(id)]);
    if (!icsRows.length) { connection.release(); return res.status(404).json({ error: 'ICS not found' }); }
    const ics = icsRows[0];

    // Get all versions by base icsID - support both -v and . formats
    const baseIcsID = ics.icsID 
      ? (ics.icsID.includes('-v') ? ics.icsID.split('-v')[0] : ics.icsID.split('.')[0])
      : null;

    let allVersions;
    if (baseIcsID) {
      [allVersions] = await connection.query(
        `SELECT i.*,
          CONCAT(e.firstName, ' ', e.lastName) as endUserName, e.position as endUserPosition
         FROM ics i
         LEFT JOIN employeemanagement e ON i.endUserInternalID = e.id
         WHERE i.icsID = ? OR i.icsID LIKE ?
         ORDER BY i.versionNumber ASC`,
        [baseIcsID, `${baseIcsID}-v%`]
      );
    } else {
      // Fallback: just return this single record
      [allVersions] = await connection.query(
        `SELECT i.*,
          CONCAT(e.firstName, ' ', e.lastName) as endUserName, e.position as endUserPosition
         FROM ics i
         LEFT JOIN employeemanagement e ON i.endUserInternalID = e.id
         WHERE i.id = ?`,
        [parseInt(id)]
      );
    }

    // Get transfer records — query by ALL version row IDs since each transfer stores the row id at time of transfer
    const allVersionIDs = allVersions.map(v => v.id);
    const [transfers] = await connection.query(
      `SELECT t.*,
        CONCAT(s.firstName, ' ', s.lastName) as senderName, s.position as senderPosition,
        CONCAT(r.firstName, ' ', r.lastName) as receiverName, r.position as receiverPosition
       FROM ics_transfer t
       LEFT JOIN employeemanagement s ON t.senderEmployeeID = s.id
       LEFT JOIN employeemanagement r ON t.receiverEmployeeID = r.id
       WHERE t.icsID IN (${allVersionIDs.map(() => '?').join(',')})
       ORDER BY t.createdAt ASC`,
      allVersionIDs
    );

    connection.release();

    // Build version list matching each ICS row to its transfer record
    const versions = allVersions.map((v, i) => {
      const transfer = transfers[i - 1]; // v1 has no transfer, v2 uses transfers[0], etc.
      const prevVersion = i > 0 ? allVersions[i - 1] : null;

      // Sender: use transfer record if available, otherwise fall back to previous version's end user
      const senderName = transfer?.senderName || prevVersion?.endUserName || null;
      const senderPosition = transfer?.senderPosition || prevVersion?.endUserPosition || null;

      return {
        version: v.versionNumber || (i + 1),
        label: v.versionNumber === 1 ? 'v1 — Original ICS' : `v${v.versionNumber}`,
        filePath: v.filetype,
        createdAt: v.createdAt,
        isOriginal: v.versionNumber === 1,
        // ICS Details
        propertyName: v.propertyName,
        status: v.status,
        quantity: v.quantity,
        unit: v.unit,
        unitCost: v.unitCost,
        totalCost: v.totalCost,
        descriptions: v.descriptions,
        inventoryItemNumber: v.inventoryItemNumber,
        estimatedUsefulLife: v.estimatedUsefulLife,
        // User Details
        endUserName: v.endUserName,
        endUserPosition: v.endUserPosition,
        senderName,
        senderPosition,
        transferDate: transfer?.transferDate || null,
      };
    });

    res.json({ success: true, versions });
  } catch (error) {
    console.error('ICS history error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Update property
// ---------------------------------------------------------------------------
app.put('/properties/:propertyID', propertyUpload.single('file'), async (req, res) => {
  try {
    const { propertyID } = req.params;
    const {
      parNo,
      propertyName,
      description,
      status,
      unitCost,
      unit,
      supplier,
      dateAcquired,
      serialNo,
      poNo,
      invoiceNo,
      estUsageLife,
      endUserID,
      endUserName,
      endUser,
      quantity,
    } = req.body;

    const normalizedParNo = parNo || null;
    const normalizedDescription = description || null;
    const normalizedStatus = status || null;
    const normalizedUnit = unit || null;
    const normalizedUnitCost = unitCost || null;
    const normalizedSerialNo = serialNo || null;
    const normalizedPoNo = poNo ? String(poNo).trim() || null : null;
    const normalizedInvoiceNo = invoiceNo ? String(invoiceNo).trim() || null : null;
    const normalizedEstUsageLife = estUsageLife || null;
    const endUserNameValue = endUserName || endUser || endUserID || null;

    if (!normalizedParNo || !propertyName || !normalizedStatus || !normalizedUnit || !normalizedUnitCost || !supplier || !dateAcquired || !normalizedPoNo || !normalizedInvoiceNo || !normalizedEstUsageLife || !endUserNameValue) {
      return res.status(400).json({
        error: 'Missing required fields: parNo, propertyName, status, unit, unitCost, supplier, dateAcquired, poNo, invoiceNo, estUsageLife, endUserID'
      });
    }

    const connection = await pool.getConnection();

    try {
      // Check if PAR NO. already exists for a different property (must be unique)
      const [existingParNo] = await connection.query(
        `SELECT propertyID, parNo FROM properties 
         WHERE parNo = ? AND propertyID NOT LIKE ? 
         LIMIT 1`,
        [normalizedParNo, `${propertyID.split('.')[0]}%`]
      );
      
      if (existingParNo.length > 0) {
        connection.release();
        return res.status(400).json({ 
          error: `PAR NO. "${normalizedParNo}" already exists for property ${existingParNo[0].propertyID}. PAR numbers must be unique.` 
        });
      }
      
      // Convert employee name to internal ID
      let endEmployeeInternalID = null;
      
      if (endUserNameValue) {
        const [employees] = await connection.query(
          `SELECT id FROM employeemanagement 
           WHERE CONCAT(firstName, ' ', lastName) = ? OR employeeID = ?
           LIMIT 1`,
          [endUserNameValue, endUserNameValue]
        );
        
        if (employees.length > 0) {
          endEmployeeInternalID = employees[0].id;
        }
      }

      // Get the current property (exact propertyID match, no version suffix)
      const basePropertyID = propertyID.includes('-v') ? propertyID.split('-v')[0] : propertyID.split('.')[0];
      const [existingRows] = await connection.query(
        `SELECT * FROM properties WHERE propertyID = ?`,
        [propertyID]
      );
      
      if (existingRows.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Property not found' });
      }

      const existingProperty = existingRows[0];
      const existingFile = existingProperty.fileUpload || null;
      
      // Get current version number from the property
      const currentVersionNumber = existingProperty.versionNumber || 1;
      const nextVersionNumber = currentVersionNumber + 1;
      
      // Store the current state as version history (before updating)
      const versionHistoryPropertyID = `${basePropertyID}-v${currentVersionNumber}`;
      
      // Insert the current property state as a version history record preserving original timestamp
      try {
        await connection.query(
          `INSERT INTO properties (propertyID, departmentID, versionNumber, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, fileUpload, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            versionHistoryPropertyID,
            existingProperty.departmentID,
            currentVersionNumber,
            existingProperty.parNo,
            existingProperty.propertyName,
            existingProperty.description,
            existingProperty.status,
            existingProperty.unit,
            existingProperty.unitCost,
            existingProperty.supplier,
            existingProperty.dateAcquired,
            existingProperty.serialNo,
            existingProperty.poNo,
            existingProperty.invoiceNo,
            existingProperty.estUsageLife,
            existingProperty.endEmployeeInternalID,
            existingProperty.originalEmployeeOwnerID,
            existingProperty.fileUpload,
            existingProperty.createdAt
          ]
        );
      } catch (colErr) {
        if (colErr.message && colErr.message.includes('fileUpload')) {
          await connection.query(
            `INSERT INTO properties (propertyID, departmentID, versionNumber, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              versionHistoryPropertyID,
              existingProperty.departmentID,
              currentVersionNumber,
              existingProperty.parNo,
              existingProperty.propertyName,
              existingProperty.description,
              existingProperty.status,
              existingProperty.unit,
              existingProperty.unitCost,
              existingProperty.supplier,
              existingProperty.dateAcquired,
              existingProperty.serialNo,
              existingProperty.poNo,
              existingProperty.invoiceNo,
              existingProperty.estUsageLife,
              existingProperty.endEmployeeInternalID,
              existingProperty.originalEmployeeOwnerID,
              existingProperty.createdAt
            ]
          );
        } else if (colErr.message && colErr.message.includes('versionNumber')) {
          // Fallback: if versionNumber column doesn't exist
          await connection.query(
            `INSERT INTO properties (propertyID, departmentID, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, fileUpload, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              versionHistoryPropertyID,
              existingProperty.departmentID,
              existingProperty.parNo,
              existingProperty.propertyName,
              existingProperty.description,
              existingProperty.status,
              existingProperty.unit,
              existingProperty.unitCost,
              existingProperty.supplier,
              existingProperty.dateAcquired,
              existingProperty.serialNo,
              existingProperty.poNo,
              existingProperty.invoiceNo,
              existingProperty.estUsageLife,
              existingProperty.endEmployeeInternalID,
              existingProperty.originalEmployeeOwnerID,
              existingProperty.fileUpload,
              existingProperty.createdAt
            ]
          );
        } else {
          throw colErr;
        }
      }

      // Only update file if a new one was uploaded; otherwise check fileMode
      let filePath = existingFile;
      if (req.body.mergedFilePath) {
        filePath = req.body.mergedFilePath;
      } else if (req.file) {
        filePath = `/storage/properties/${req.file.filename}`;
      } else if (req.body.overwriteFile === 'true') {
        // Overwrite mode: re-generate PAR PDF from updated form data
        try {
          let endUserFullName = endUserNameValue || '';
          let endUserPosition = '';
          if (endEmployeeInternalID) {
            const [empRows] = await connection.query(
              'SELECT firstName, lastName, position FROM employeemanagement WHERE id = ? LIMIT 1',
              [endEmployeeInternalID]
            );
            if (empRows.length) {
              endUserFullName = `${empRows[0].firstName} ${empRows[0].lastName}`.trim();
              endUserPosition = empRows[0].position || '';
            }
          }
          filePath = await generatePARPdf({
            quantity: parseInt(quantity) || 1,
            unit: normalizedUnit,
            description: normalizedDescription,
            propertyName,
            propertyID,
            dateAcquired,
            unitCost: normalizedUnitCost,
            poNo: normalizedPoNo,
            invoiceNo: normalizedInvoiceNo,
            supplier,
            employeePAR: endUserFullName,
            employeePosition: endUserPosition,
            PAR_parNO: normalizedParNo,
            PAR_userDepartment: await getDepartmentName(existingProperty.departmentID),
          });
        } catch (pdfErr) {
          console.error('PAR PDF regeneration error:', pdfErr.message);
        }
      }
      // else: keep mode — filePath stays as existingFile
      
      // Update the main property in place (same propertyID, no suffix) with new timestamp
      await connection.query(
        `UPDATE properties SET 
         versionNumber = ?, parNo = ?, propertyName = ?, description = ?, status = ?, 
         unit = ?, unitCost = ?, supplier = ?, dateAcquired = ?, serialNo = ?, 
         poNo = ?, invoiceNo = ?, estUsageLife = ?, endEmployeeInternalID = ?, 
         fileUpload = ?, quantity = ?, createdAt = NOW(), updatedAt = NOW()
         WHERE propertyID = ?`,
        [
          nextVersionNumber,
          normalizedParNo,
          propertyName,
          normalizedDescription,
          normalizedStatus,
          normalizedUnit,
          normalizedUnitCost,
          supplier,
          dateAcquired,
          normalizedSerialNo,
          normalizedPoNo,
          normalizedInvoiceNo,
          normalizedEstUsageLife,
          endEmployeeInternalID,
          filePath,
          parseInt(quantity) || 1,
          propertyID
        ]
      );

      connection.release();

      // Log the action
      const actorUserID = req.headers['x-user-id'] || '';
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'UPDATE_PROPERTY', { propertyID: existingProperty.id }, `Updated PAR property "${propertyID}"`);

      res.status(200).json({
        success: true,
        propertyID,
        message: 'Property updated successfully'
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (error) {
    console.error('Update property error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Condemn property
// ---------------------------------------------------------------------------
app.put('/properties/:propertyID/condemn', async (req, res) => {
  try {
    const { propertyID } = req.params;
    const actorUserID = req.headers['x-user-id'] || '';

    const connection = await pool.getConnection();

    try {
      // Check if property exists
      const [existingProps] = await connection.query(
        'SELECT id, propertyID, propertyName, status FROM properties WHERE propertyID = ?',
        [propertyID]
      );

      if (existingProps.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Property not found' });
      }

      const property = existingProps[0];

      // Update property status to Condemned
      await connection.query(
        'UPDATE properties SET status = ? WHERE propertyID = ?',
        ['Condemned', propertyID]
      );

      connection.release();

      // Log the action
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'CONDEMN_PROPERTY', { propertyID: property.id }, `Condemned property "${propertyID}"`);

      res.status(200).json({
        success: true,
        propertyID,
        message: 'Property condemned successfully'
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (err) {
    console.error('Condemn property error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Transfer property to new end user
// ---------------------------------------------------------------------------
app.put('/properties/:propertyID/transfer', async (req, res) => {
  try {
    const { propertyID } = req.params;
    const { endUserID, dateAcquired } = req.body;
    const actorUserID = req.headers['x-user-id'] || '';

    if (!endUserID || !dateAcquired) {
      return res.status(400).json({ 
        error: 'Missing required fields: endUserID and dateAcquired' 
      });
    }

    const connection = await pool.getConnection();

    try {
      // Convert employee name to internal ID
      let endEmployeeInternalID = null;
      
      if (endUserID) {
        const [employees] = await connection.query(
          `SELECT id FROM employeemanagement 
           WHERE CONCAT(firstName, ' ', lastName) = ? OR employeeID = ?
           LIMIT 1`,
          [endUserID, endUserID]
        );
        
        if (employees.length > 0) {
          endEmployeeInternalID = employees[0].id;
        }
      }

      // Check if property exists and get originalEmployeeOwnerID
      const [existingProps] = await connection.query(
        'SELECT id, propertyID, propertyName, endEmployeeInternalID, originalEmployeeOwnerID, dateAcquired FROM properties WHERE propertyID = ?',
        [propertyID]
      );

      if (existingProps.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Property not found' });
      }

      const property = existingProps[0];
      const propertyInternalID = property.id;
      const previousEndEmployeeID = property.endEmployeeInternalID;
      const previousDateAcquired = property.dateAcquired;

      // Block transfer to same end user
      if (endEmployeeInternalID && endEmployeeInternalID === previousEndEmployeeID) {
        connection.release();
        return res.status(400).json({ error: 'Cannot transfer to the same end user' });
      }
      
      // Get originalEmployeeOwnerID from properties table (it never changes)
      const originalEmployeeOwnerID = property.originalEmployeeOwnerID || previousEndEmployeeID;

      // Get sender (previous end user) info
      let senderName = '', senderPosition = '';
      if (previousEndEmployeeID) {
        const [senders] = await connection.query(
          'SELECT firstName, lastName, position FROM employeemanagement WHERE id = ? LIMIT 1',
          [previousEndEmployeeID]
        );
        if (senders.length) {
          senderName = `${senders[0].firstName} ${senders[0].lastName}`.trim();
          senderPosition = senders[0].position || '';
        }
      }

      // Get receiver (new end user) info
      let receiverName = endUserID || '', receiverPosition = '';
      if (endEmployeeInternalID) {
        const [receivers] = await connection.query(
          'SELECT firstName, lastName, position FROM employeemanagement WHERE id = ? LIMIT 1',
          [endEmployeeInternalID]
        );
        if (receivers.length) {
          receiverName = `${receivers[0].firstName} ${receivers[0].lastName}`.trim();
          receiverPosition = receivers[0].position || '';
        }
      }

      // Get full property details for PDF generation
      const [propDetails] = await connection.query('SELECT * FROM properties WHERE propertyID = ?', [propertyID]);
      const prop = propDetails[0] || {};

      // Generate new PAR PDF with transfer info
      let transferPdfPath = null;
      try {
        transferPdfPath = await generatePARPdf({
          quantity: prop.quantity || 1,
          unit: prop.unit,
          description: prop.description,
          propertyName: prop.propertyName,
          propertyID,
          dateAcquired,
          unitCost: prop.unitCost,
          poNo: prop.poNo,
          invoiceNo: prop.invoiceNo,
          supplier: prop.supplier,
          employeePAR: receiverName,
          employeePosition: receiverPosition,
          PAR_parNO: prop.parNo,
          PAR_userDepartment: await getDepartmentName(prop.departmentID),
          PAR_senderName: senderName,
          PAR_senderPosition: senderPosition,
          PAR_receiverName: receiverName,
          PAR_receiverPosition: receiverPosition,
          PAR_dateTransferred: dateAcquired,
        });
      } catch (pdfErr) {
        console.error('PAR transfer PDF error:', pdfErr.message);
      }

      // Create version history record before updating (preserve current state)
      const basePropertyID = propertyID.includes('-v') ? propertyID.split('-v')[0] : propertyID.split('.')[0];
      const [currentPropRows] = await connection.query('SELECT * FROM properties WHERE propertyID = ?', [propertyID]);
      if (currentPropRows.length > 0) {
        const cur = currentPropRows[0];
        const currentVersionNumber = cur.versionNumber || 1;
        const versionHistoryPropertyID = `${basePropertyID}-v${currentVersionNumber}`;
        try {
          await connection.query(
            `INSERT INTO properties (propertyID, departmentID, versionNumber, parNo, propertyName, description, status, unit, unitCost, supplier, dateAcquired, serialNo, poNo, invoiceNo, estUsageLife, endEmployeeInternalID, originalEmployeeOwnerID, fileUpload, quantity, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [versionHistoryPropertyID, cur.departmentID, currentVersionNumber, cur.parNo, cur.propertyName, cur.description, cur.status, cur.unit, cur.unitCost, cur.supplier, cur.dateAcquired, cur.serialNo, cur.poNo, cur.invoiceNo, cur.estUsageLife, cur.endEmployeeInternalID, cur.originalEmployeeOwnerID, cur.fileUpload, cur.quantity || 1, cur.createdAt]
          );
          // Bump version number on main record
          await connection.query('UPDATE properties SET versionNumber = ? WHERE propertyID = ?', [currentVersionNumber + 1, propertyID]);
        } catch (vErr) { console.error('Version history insert error:', vErr.message); }
      }

      // Update property with new end user, date acquired, and transfer PDF
      await connection.query(
        'UPDATE properties SET endEmployeeInternalID = ?, dateAcquired = ?, fileUpload = COALESCE(?, fileUpload) WHERE propertyID = ?',
        [endEmployeeInternalID, dateAcquired, transferPdfPath, propertyID]
      );

      // Save transfer history to transferassetproperty table
      const transferUserInternalID = parseInt(actorUserID, 10) || null;
      const remarks = `Transferred from employee ID ${previousEndEmployeeID || 'N/A'} to ${endEmployeeInternalID}`;
      
      // Insert with correct column names: propertyInternalID, transferUserInternalID, originalEmployeeOwnerID
      await connection.query(
        'INSERT INTO transferassetproperty (propertyInternalID, departmentID, transferUserInternalID, originalEmployeeOwnerID, dateTransfer, remarks, createdAt) VALUES (?, 1, ?, ?, ?, ?, NOW())',
        [propertyInternalID, transferUserInternalID, originalEmployeeOwnerID, dateAcquired, remarks]
      );

      connection.release();

      // Log the action
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'TRANSFER_PROPERTY', { propertyID: propertyInternalID, employeeID: endEmployeeInternalID }, `Transferred property "${propertyID}" to ${endUserID}`);

      res.status(200).json({
        success: true,
        propertyID,
        message: 'Property transferred successfully'
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (err) {
    console.error('Transfer property error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all documents
// ---------------------------------------------------------------------------
app.get('/documents', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    console.log('GET /documents - Headers:', { userRole, userDepartmentID });
    
    const connection = await pool.getConnection();
    let documents = [];
    
    try {
      // Build query with department filtering
      // Note: receivedByUserInternalID now stores employee internal ID (not user ID)
      let query = `SELECT d.docID, d.nameSender, d.receivedByUserInternalID,
                d.dateReceived, d.datePassed, d.docType, d.subjects, d.docStatus,
                d.docDescription, d.referenCode, d.fileUpload,
                e.firstName as receivedByFirstName, e.lastName as receivedByLastName
         FROM documents d
         LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
         WHERE d.docID NOT LIKE '%-v%'`;
      
      let params = [];
      
      // Superadmin sees all departments, others see only their department
      if (userRole !== 'superadmin' && userDepartmentID) {
        console.log('Adding department filter for departmentID:', userDepartmentID);
        query += ' AND d.departmentID = ?';
        params.push(userDepartmentID);
      } else {
        console.log('No department filter - showing all (superadmin or no departmentID)');
      }
      
      query += ' ORDER BY d.createdAt DESC';
      
      console.log('Query:', query);
      console.log('Params:', params);
      
      [documents] = await connection.query(query, params);
      console.log('Found documents:', documents.length);
      
      // Debug: Log first document to see what data we're getting
      if (documents.length > 0) {
        console.log('Sample document data:', {
          docID: documents[0].docID,
          receivedByUserInternalID: documents[0].receivedByUserInternalID,
          receivedByFirstName: documents[0].receivedByFirstName,
          receivedByLastName: documents[0].receivedByLastName
        });
      }
    } catch (qErr) {
      if (qErr.message && qErr.message.includes("doesn't exist")) {
        connection.release();
        return res.status(500).json({ 
          error: 'Documents table does not exist. Please create it first.' 
        });
      }
      
      // Fallback for older schema
      try {
        let query = 'SELECT docID, nameSender, dateReceived, datePassed, docType, subjects, docStatus, docDescription, referenCode, fileUpload FROM documents WHERE docID NOT LIKE "%-v%"';
        let params = [];
        
        if (userRole !== 'superadmin' && userDepartmentID) {
          query += ' AND departmentID = ?';
          params.push(userDepartmentID);
        }
        
        query += ' ORDER BY createdAt DESC';
        [documents] = await connection.query(query, params);
      } catch (fallbackErr) {
        let query = 'SELECT docID, nameSender, dateReceived, datePassed, docType, subjects, docStatus, docDescription, referenCode, fileUpload FROM documents WHERE docID NOT LIKE "%-v%"';
        let params = [];
        
        if (userRole !== 'superadmin' && userDepartmentID) {
          query += ' AND departmentID = ?';
          params.push(userDepartmentID);
        }
        
        query += ' ORDER BY dateReceived DESC';
        [documents] = await connection.query(query, params);
      }
      documents.forEach(d => {
        d.receivedByName = null;
        d.receivedByFirstName = null;
        d.receivedByLastName = null;
      });
    }
    
    connection.release();

    const mappedDocuments = documents.map(doc => {
      const fileVal = doc.fileUpload;
      const filePath = isValidFilePath(fileVal) ? (fileVal.startsWith('/') ? fileVal : `/storage/documents/${fileVal}`) : null;
      
      // Build display name from employee data
      const displayName = (doc.receivedByFirstName && doc.receivedByLastName
          ? `${doc.receivedByFirstName} ${doc.receivedByLastName}`.trim()
          : null);
      
      return {
        ...doc,
        filePath,
        receivedByName: displayName,
      };
    });

    res.json(mappedDocuments);
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get unique reference codes
// ---------------------------------------------------------------------------
app.get('/documents/reference-codes', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    console.log('GET /documents/reference-codes - Headers:', { userRole, userDepartmentID });
    
    const connection = await pool.getConnection();
    
    try {
      let where = 'WHERE d.referenCode IS NOT NULL AND d.referenCode != \'\' AND d.docID NOT LIKE \'%-v%\'';
      const params = [];
      
      // Superadmin sees all departments, others see only their department
      if (userRole !== 'superadmin' && userDepartmentID) {
        console.log('Adding department filter for departmentID:', userDepartmentID);
        where += ' AND d.departmentID = ?';
        params.push(userDepartmentID);
      } else {
        console.log('No department filter - showing all (superadmin or no departmentID)');
      }
      
      // Get the latest document for each reference code with all fields
      // Use a subquery to count only non-version documents
      const query = `SELECT 
           d.referenCode,
           d.docType,
           d.subjects,
           d.docDescription,
           d.nameSender,
           d.docStatus,
           d.datePassed,
           d.dateReceived,
           CONCAT(e.firstName, ' ', e.lastName) as receivedByName,
           (SELECT COUNT(DISTINCT d2.docID) 
            FROM documents d2 
            WHERE d2.referenCode = d.referenCode 
            AND d2.docID NOT LIKE '%-v%') as documentCount
         FROM documents d
         LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
         ${where}
         GROUP BY d.referenCode, d.docType, d.subjects, d.docDescription, d.nameSender, 
                  d.docStatus, d.datePassed, d.dateReceived, e.firstName, e.lastName
         ORDER BY d.referenCode ASC`;
      
      console.log('Query:', query);
      console.log('Params:', params);
      
      const [rows] = await connection.query(query, params);
      console.log('Found reference codes:', rows.length);
      connection.release();
      res.json(rows);
    } catch (err) {
      connection.release();
      console.error('Get reference codes error:', err);
      res.status(500).json({ error: err.message });
    }
  } catch (error) {
    console.error('Get reference codes error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get documents by reference code
// ---------------------------------------------------------------------------
app.get('/documents/by-reference/:referenCode', async (req, res) => {
  try {
    const { referenCode } = req.params;
    
    const connection = await pool.getConnection();
    
    try {
      const [rows] = await connection.query(
        `SELECT d.docID, d.subjects, d.docStatus, d.nameSender, d.docType, d.docDescription, d.dateReceived,
                CONCAT(e.firstName, ' ', e.lastName) as receivedByName
         FROM documents d
         LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
         WHERE d.referenCode = ?
         ORDER BY d.dateReceived DESC`,
        [referenCode]
      );
      connection.release();
      res.json(rows);
    } catch (err) {
      connection.release();
      console.error('Get documents by reference error:', err);
      res.status(500).json({ error: err.message });
    }
  } catch (error) {
    console.error('Get documents by reference error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Merge multiple images into a single PDF
// ---------------------------------------------------------------------------
const multiImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  }
});

app.post('/merge-images-to-pdf', multiImageUpload.array('images', 20), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No images provided' });
    }

    const pdfDoc = await PDFDocument.create();

    for (const file of req.files) {
      let image;
      if (file.mimetype === 'image/png') {
        image = await pdfDoc.embedPng(file.buffer);
      } else {
        image = await pdfDoc.embedJpg(file.buffer);
      }
      const page = pdfDoc.addPage([image.width, image.height]);
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    }

    const pdfBytes = await pdfDoc.save();
    const filename = `merged-${Date.now()}.pdf`;

    // dest=documents saves to documents folder, default is properties
    const isDocuments = req.query.dest === 'documents';
    const outputDir = isDocuments ? storageDir : propertiesStorageDir;
    const storagePrefix = isDocuments ? '/storage/documents' : '/storage/properties';

    const outputPath = path.join(outputDir, filename);
    fs.writeFileSync(outputPath, pdfBytes);

    res.json({ filePath: `${storagePrefix}/${filename}` });
  } catch (err) {
    console.error('Merge images to PDF error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Add new document - CORRECTED VERSION
// ---------------------------------------------------------------------------
app.post('/documents', upload.single('file'), async (req, res) => {
  try {
    const {
      nameSender,
      receivedByUserID,  // This might be a name or user ID from frontend
      receivedByName,
      dateReceived,
      datePassed,
      docType,
      subjects,
      docStatus,
      docDescription,
    } = req.body;

    const userDepartmentID = req.headers['x-department-id'] || '1';

    const hasReceivedBy = (receivedByName && String(receivedByName).trim()) || (receivedByUserID && String(receivedByUserID).trim());
    if (!hasReceivedBy || !docType || !subjects || !dateReceived || !datePassed) {
      return res.status(400).json({ error: 'Missing required fields: receivedByName, docType, subjects, dateReceived, datePassed' });
    }

    if (!req.file && !req.body.mergedFilePath) {
      return res.status(400).json({ error: 'File upload is required' });
    }

    const connection = await pool.getConnection();
    
    // Convert receivedByName to employee internal ID (not user ID)
    const receivedByNameValue = receivedByName || receivedByUserID;
    let receivedByUserInternalID = null;
    
    console.log('[POST /documents] ===== EMPLOYEE LOOKUP DEBUG =====');
    console.log('[POST /documents] receivedByName from form:', receivedByName);
    console.log('[POST /documents] receivedByUserID from form:', receivedByUserID);
    console.log('[POST /documents] Using value:', receivedByNameValue);
    
    if (receivedByNameValue) {
      // Find employee by name in employeemanagement table
      const [employees] = await connection.query(
        `SELECT id, firstName, lastName, CONCAT(firstName, ' ', lastName) as fullName 
         FROM employeemanagement
         WHERE CONCAT(firstName, ' ', lastName) = ?
         LIMIT 1`,
        [receivedByNameValue]
      );
      
      console.log('[POST /documents] Query executed: CONCAT(firstName, \' \', lastName) = ?', receivedByNameValue);
      console.log('[POST /documents] Employee lookup result:', employees);
      
      if (employees.length > 0) {
        receivedByUserInternalID = employees[0].id; // This is actually employee internal ID now
        console.log('[POST /documents] ✓ Found employee ID:', receivedByUserInternalID, 'for', employees[0].fullName);
      } else {
        console.log('[POST /documents] ✗ No employee found with exact name:', receivedByNameValue);
        
        // Debug: Show sample employees
        const [sampleEmployees] = await connection.query(
          `SELECT id, firstName, lastName, CONCAT(firstName, ' ', lastName) as fullName 
           FROM employeemanagement 
           WHERE employeeStatus = 'Active'
           LIMIT 5`
        );
        console.log('[POST /documents] Sample employees in database:', sampleEmployees);
      }
    }
    console.log('[POST /documents] Final receivedByUserInternalID to save:', receivedByUserInternalID);
    console.log('[POST /documents] ===== END DEBUG =====');
    
    // Handle reference code: use provided one or auto-generate
    const referenCode = req.body.referenCode && req.body.referenCode.trim() 
      ? req.body.referenCode.trim() 
      : generateReferenceCode(docType);
    
    // Generate document ID - if using existing reference code, check for sequential numbering
    let docID;
    if (req.body.referenCode && req.body.referenCode.trim()) {
      // Using existing reference code - find existing documents with same reference code
      // Exclude version history records (those with -v in docID)
      const [existingDocs] = await connection.query(
        `SELECT docID FROM documents WHERE referenCode = ? AND docID NOT LIKE '%-v%' ORDER BY docID ASC`,
        [referenCode]
      );
      
      if (existingDocs.length > 0) {
        // Use the base docID from the first document and add sequential number
        const baseDocID = existingDocs[0].docID.split('-').slice(0, 3).join('-'); // Get DOCU-YEAR-RANDOM part
        const sequenceNumber = existingDocs.length + 1;
        docID = `${baseDocID}-${sequenceNumber}`;
      } else {
        // No existing documents with this reference code, generate new base ID
        docID = generateDocID(datePassed);
      }
    } else {
      // Auto-generating reference code, create new base document ID
      docID = generateDocID(datePassed);
    }

    try {
      // Create file path relative to storage - store path only, not file content
      const filePath = req.body.mergedFilePath || `/storage/documents/${req.file.filename}`;

      // Insert with receivedByUserInternalID (new structure)
      const [insertResult] = await connection.query(
        `INSERT INTO documents (docID, departmentID, versionNumber, nameSender, receivedByUserInternalID, dateReceived, datePassed, docType, subjects, docStatus, docDescription, fileUpload, referenCode, createdAt)
         VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [docID, userDepartmentID, nameSender || null, receivedByUserInternalID, dateReceived, datePassed, docType, subjects, docStatus || 'Ongoing', docDescription || null, filePath, referenCode]
      );
      
      const documentInternalID = insertResult.insertId;

      // Sync status of all linked documents with the same reference code
      let linkedUpdatedCount = 0;
      const effectiveStatus = docStatus || 'Ongoing';
      console.log(`[ADD] Checking status sync: docStatus=${effectiveStatus}, referenCode=${referenCode}`);
      if (referenCode && effectiveStatus) {
        try {
          const [updateResult] = await connection.query(
            `UPDATE documents 
             SET docStatus = ?
             WHERE referenCode = ? AND docID != ? AND docStatus != ? AND docStatus != 'Archived'`,
            [effectiveStatus, referenCode, docID, effectiveStatus]
          );
          linkedUpdatedCount = updateResult.affectedRows;
          if (linkedUpdatedCount > 0) {
            console.log(`[ADD] Synced ${linkedUpdatedCount} linked documents to status '${effectiveStatus}' with reference code: ${referenCode}`);
          } else {
            console.log(`[ADD] No linked documents found to sync with reference code: ${referenCode}`);
          }
        } catch (linkErr) {
          console.error('[ADD] Error syncing linked documents:', linkErr);
          // Don't throw - main insert succeeded
        }
      } else {
        console.log(`[ADD] Skipping sync: referenCode=${referenCode}, effectiveStatus=${effectiveStatus}`);
      }

      connection.release();

      console.log('Document added successfully:', docID);

      // Log the action
      const actorUserID = req.headers['x-user-id'] || '';
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'CREATE_DOCUMENT', { documentID: documentInternalID }, `Added document "${subjects}" (${docType}) — ${docID}`);

      res.status(201).json({
        success: true,
        docID,
        message: linkedUpdatedCount > 0 
          ? `Document added successfully. Also synced ${linkedUpdatedCount} linked document(s) to '${effectiveStatus}'.`
          : 'Document added successfully',
        linkedUpdatedCount
      });
    } catch (dbError) {
      connection.release();
      // Delete the uploaded file if database insert fails
      if (req.file) {
        fs.unlink(req.file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      }
      console.error('Database insert error:', dbError);
      throw dbError;
    }
  } catch (err) {
    console.error('Add document error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Update document
// ---------------------------------------------------------------------------
app.put('/documents/:docID', upload.single('file'), async (req, res) => {
  try {
    const { docID } = req.params;
    const {
      nameSender,
      receivedByUserID,  // This might be a name from frontend
      receivedByName,
      dateReceived,
      datePassed,
      docType,
      subjects,
      docStatus,
      docDescription,
      referenCode,
    } = req.body;

    // Validate required fields
    const hasReceivedBy = (receivedByName && String(receivedByName).trim()) || (receivedByUserID && String(receivedByUserID).trim());
    if (!hasReceivedBy || !docType || !subjects || !dateReceived || !datePassed) {
      return res.status(400).json({ error: 'Missing required fields: receivedByName, docType, subjects, dateReceived, datePassed' });
    }

    const connection = await pool.getConnection();

    try {
      // Convert receivedByName to employee internal ID (not user ID)
      const receivedByNameValue = receivedByName || receivedByUserID;
      let receivedByUserInternalID = null;
      
      if (receivedByNameValue) {
        // Find employee by name in employeemanagement table
        const [employees] = await connection.query(
          `SELECT id FROM employeemanagement
           WHERE CONCAT(firstName, ' ', lastName) = ?
           LIMIT 1`,
          [receivedByNameValue]
        );
        
        if (employees.length > 0) {
          receivedByUserInternalID = employees[0].id; // This is actually employee internal ID now
        }
      }
      
      // Get the current document (exact docID match, no version suffix logic)
      const [existingDocs] = await connection.query(
        `SELECT * FROM documents WHERE docID = ?`,
        [docID]
      );

      if (existingDocs.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Document not found' });
      }

      const existingDoc = existingDocs[0];
      const existingFile = existingDoc.fileUpload;
      let filePath = existingFile; // Keep existing file by default

      // Create version history entry - use versionNumber field instead of docID suffix
      const baseDocID = docID.includes('.') ? docID.split('.')[0] : docID;
      
      // Get current version number from the document
      const currentVersionNumber = existingDoc.versionNumber || 1;
      const nextVersionNumber = currentVersionNumber + 1;
      
      // Store the current state as version history (before updating)
      // Use a clean version history docID format
      const versionHistoryDocID = `${baseDocID}-v${currentVersionNumber}`;
      
      // Insert the current document state as a version history record preserving original timestamp
      await connection.query(
        `INSERT INTO documents (docID, departmentID, versionNumber, nameSender, receivedByUserInternalID, dateReceived, datePassed, docType, subjects, docStatus, docDescription, fileUpload, referenCode, createdAt)
         VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          versionHistoryDocID,
          currentVersionNumber,
          existingDoc.nameSender,
          existingDoc.receivedByUserInternalID,
          existingDoc.dateReceived,
          existingDoc.datePassed,
          existingDoc.docType,
          existingDoc.subjects,
          existingDoc.docStatus,
          existingDoc.docDescription,
          existingDoc.fileUpload,
          existingDoc.referenCode,
          existingDoc.createdAt
        ]
      );

      // Handle file based on mode sent from frontend
      if (req.body.mergedFilePath) {
        filePath = req.body.mergedFilePath;
      } else if (req.file) {
        filePath = `/storage/documents/${req.file.filename}`;
        // DON'T delete old file - keep it for version history
      }
      // else: keep mode — filePath stays as existingDoc.fileUpload (set earlier)
      
      // Keep the existing reference code (don't change it during edit)
      const finalReferenCode = existingDoc.referenCode;
      
      // If the current docID has a version suffix, we need to update it to the base ID
      const shouldUpdateToBaseID = docID.includes('.');
      const finalDocID = baseDocID; // Always use base ID for main document
      
      // Update the main document in place (same docID or convert to base ID) with new timestamp
      if (shouldUpdateToBaseID) {
        // Delete the old versioned record and insert as base ID
        await connection.query(`DELETE FROM documents WHERE docID = ?`, [docID]);
        
        await connection.query(
          `INSERT INTO documents (docID, departmentID, versionNumber, nameSender, receivedByUserInternalID, dateReceived, datePassed, docType, subjects, docStatus, docDescription, fileUpload, referenCode, createdAt, updatedAt)
           VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            finalDocID, nextVersionNumber, nameSender || null, receivedByUserInternalID,
            dateReceived, datePassed, docType, subjects, docStatus || 'Ongoing',
            docDescription || null, filePath, finalReferenCode
          ]
        );
      } else {
        // Regular update for documents that already have base ID - UPDATE IN PLACE with new timestamp
        await connection.query(
          `UPDATE documents SET 
           versionNumber = ?, nameSender = ?, receivedByUserInternalID = ?, 
           dateReceived = ?, datePassed = ?, docType = ?, subjects = ?, docStatus = ?, 
           docDescription = ?, fileUpload = ?, createdAt = NOW(), updatedAt = NOW()
           WHERE docID = ?`,
          [
            nextVersionNumber, nameSender || null, receivedByUserInternalID,
            dateReceived, datePassed, docType, subjects, docStatus || 'Ongoing',
            docDescription || null, filePath, docID
          ]
        );
      }

      // Sync status of all linked documents with the same reference code
      let linkedUpdatedCount = 0;
      if (finalReferenCode && docStatus) {
        try {
          const [updateResult] = await connection.query(
            `UPDATE documents 
             SET docStatus = ?
             WHERE referenCode = ? AND docID != ? AND docStatus != ? AND docStatus != 'Archived'`,
            [docStatus, finalReferenCode, docID, docStatus]
          );
          linkedUpdatedCount = updateResult.affectedRows;
          if (linkedUpdatedCount > 0) {
            console.log(`[EDIT] Synced ${linkedUpdatedCount} linked documents to status '${docStatus}' with reference code: ${finalReferenCode}`);
          }
        } catch (linkErr) {
          console.error('[EDIT] Error syncing linked documents:', linkErr);
          // Don't throw - main update succeeded
        }
      }

      connection.release();

      console.log('Document updated with version history:', baseDocID);

      // Get the document internal ID for logging
      const connection2 = await pool.getConnection();
      const [docForLog] = await connection2.query('SELECT id FROM documents WHERE docID = ?', [shouldUpdateToBaseID ? finalDocID : docID]);
      connection2.release();
      const documentInternalID = docForLog.length > 0 ? docForLog[0].id : null;

      // Log the action
      const actorUserID = req.headers['x-user-id'] || '';
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'UPDATE_DOCUMENT', { documentID: documentInternalID }, `Updated document "${docID}"`);

      res.status(200).json({
        success: true,
        docID: shouldUpdateToBaseID ? finalDocID : docID, // Return the final docID (base ID if changed)
        referenCode: finalReferenCode,
        message: linkedUpdatedCount > 0 
          ? `Document updated successfully. Also synced ${linkedUpdatedCount} linked document(s) to '${docStatus}'.`
          : 'Document updated successfully',
        linkedUpdatedCount
      });
    } catch (dbError) {
      connection.release();
      
      // Delete the newly uploaded file if database update fails
      if (req.file) {
        fs.unlink(req.file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      }
      console.error('Database update error:', dbError);
      throw dbError;
    }
  } catch (err) {
    console.error('Update document error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Archive document
// ---------------------------------------------------------------------------
app.put('/documents/:docID/archive', async (req, res) => {
  try {
    const { docID } = req.params;
    const actorUserID = req.headers['x-user-id'] || '';

    const connection = await pool.getConnection();

    try {
      // Check if document exists
      const [existingDocs] = await connection.query(
        'SELECT id, docID, subjects, docStatus FROM documents WHERE docID = ?',
        [docID]
      );

      if (existingDocs.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Document not found' });
      }

      const document = existingDocs[0];
      const documentInternalID = document.id;

      // Update document status to Archived
      await connection.query(
        'UPDATE documents SET docStatus = ? WHERE docID = ?',
        ['Archived', docID]
      );

      connection.release();

      // Log the action
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(actorUserID, 'ARCHIVE_DOCUMENT', { documentID: documentInternalID }, `Archived document "${docID}"`);

      res.status(200).json({
        success: true,
        docID,
        message: 'Document archived successfully'
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (err) {
    console.error('Archive document error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Generate Document Report
// ---------------------------------------------------------------------------
app.post('/reports/documents/generate', async (req, res) => {
  try {
    const { startDate, endDate, documentTypes, statuses, userID } = req.body;
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];

    console.log('DEBUG - Report request received:', { startDate, endDate, documentTypes, statuses, userID });

    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'Start date and end date are required' });
    }

    if (!userID) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const connection = await pool.getConnection();

    try {
      // Get user info for report metadata
      const [userRows] = await connection.query(
        `SELECT u.name, u.accessRole, u.departmentID, d.departmentName
         FROM users u
         LEFT JOIN departments d ON u.departmentID = d.id
         WHERE u.id = ?`,
        [userID]
      );

      if (userRows.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'User not found' });
      }

      const user = userRows[0];

      // Build WHERE clause for filtering
      // Exclude version history documents (docID containing '-v')
      // For Archived/For Archival status: also include docs updated (archived) within the date range
      // For other statuses or "All": filter by datePassed only
      const hasArchivedStatus = statuses && statuses.length > 0 && (statuses.includes('Archived') || statuses.includes('For Archival'));
      
      console.log('DEBUG - hasArchivedStatus calculation:', { 
        statuses, 
        hasArchivedStatus,
        isNull: !statuses,
        isEmpty: statuses?.length === 0,
        hasArchived: statuses?.includes('Archived'),
        hasForArchival: statuses?.includes('For Archival')
      });
      
      const queryParams = [];
      let whereClause;
      if (hasArchivedStatus) {
        // Include docs where datePassed OR updatedAt falls in range (catches archived docs)
        whereClause = "WHERE (DATE(d.datePassed) BETWEEN ? AND ? OR DATE(d.updatedAt) BETWEEN ? AND ?) AND d.docID NOT LIKE '%-v%'";
        queryParams.push(startDate, endDate, startDate, endDate);
        console.log('DEBUG - Using updatedAt OR datePassed filter');
      } else {
        whereClause = "WHERE DATE(d.datePassed) BETWEEN ? AND ? AND d.docID NOT LIKE '%-v%'";
        queryParams.push(startDate, endDate);
        console.log('DEBUG - Using datePassed only filter');
      }

      // Add department filter - superadmin sees all, others see only their department
      // Use departmentID from headers first, fall back to user's departmentID from DB
      // All users (including superadmin) are filtered to their own department in reports
      const effectiveDepartmentID = userDepartmentID || user.departmentID;
      if (effectiveDepartmentID) {
        whereClause += ' AND d.departmentID = ?';
        queryParams.push(effectiveDepartmentID);
      }

      console.log('Report Generation - Department filter:', {
        userRole,
        userDepartmentID,
        effectiveDepartmentID,
        filterApplied: !!effectiveDepartmentID
      });

      // Add document type filter if specified (only if array has items)
      if (documentTypes && Array.isArray(documentTypes) && documentTypes.length > 0) {
        const placeholders = documentTypes.map(() => '?').join(',');
        whereClause += ` AND d.docType IN (${placeholders})`;
        queryParams.push(...documentTypes);
      }

      // Add status filter if specified (only if array has items)
      if (statuses && Array.isArray(statuses) && statuses.length > 0) {
        const placeholders = statuses.map(() => '?').join(',');
        whereClause += ` AND d.docStatus IN (${placeholders})`;
        queryParams.push(...statuses);
      }

      console.log('Report Generation - Filters:', {
        startDate,
        endDate,
        documentTypes,
        statuses,
        whereClause,
        queryParams
      });

      // 1. Get total documents count
      const [totalResult] = await connection.query(
        `SELECT COUNT(*) as total FROM documents d ${whereClause}`,
        queryParams
      );
      const totalDocuments = totalResult[0].total;
      
      console.log('Report Generation - Total documents found:', totalDocuments);

      // 2. Get counts by status
      const [statusCounts] = await connection.query(
        `SELECT docStatus, COUNT(*) as count 
         FROM documents d 
         ${whereClause}
         GROUP BY docStatus`,
        queryParams
      );

      // 3. Get counts by type
      const [typeCounts] = await connection.query(
        `SELECT docType, COUNT(*) as count 
         FROM documents d 
         ${whereClause}
         GROUP BY docType
         ORDER BY count DESC`,
        queryParams
      );

      // 4. Get type × status matrix
      const [typeStatusMatrix] = await connection.query(
        `SELECT docType, docStatus, COUNT(*) as count 
         FROM documents d 
         ${whereClause}
         GROUP BY docType, docStatus`,
        queryParams
      );

      // 5. Get document details
      const [documents] = await connection.query(
        `SELECT 
          d.docID,
          d.referenCode,
          d.subjects,
          d.docType,
          d.docStatus,
          d.docDescription,
          d.dateReceived,
          d.datePassed,
          d.createdAt,
          d.fileUpload,
          d.nameSender,
          CONCAT(e.firstName, ' ', e.lastName) as receivedByName,
          d.datePassed as docEffectiveDate,
          DATEDIFF(NOW(), d.datePassed) as daysInStorage,
          DATEDIFF(NOW(), d.dateReceived) as daysInCurrentStatus
        FROM documents d
        LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
        ${whereClause}
        ORDER BY d.datePassed DESC`,
        queryParams
      );

      // 6. Get edit counts from activity log (only for documents in the result set)
      // Use internal numeric IDs to match activitylog.documentID (which is an integer FK)
      let editCountMap = {};
      
      if (documents.length > 0) {
        const [docInternalIDs] = await connection.query(
          `SELECT id, docID FROM documents WHERE docID IN (${documents.map(() => '?').join(',')})`,
          documents.map(d => d.docID)
        );
        const docIDToInternalID = {};
        docInternalIDs.forEach(row => { docIDToInternalID[row.docID] = row.id; });
        const internalIDs = docInternalIDs.map(r => r.id);

        if (internalIDs.length > 0) {
          const placeholders = internalIDs.map(() => '?').join(',');
          const [editCounts] = await connection.query(
            `SELECT 
              documentID,
              COUNT(*) as editCount
            FROM activitylog
            WHERE action IN ('UPDATE_DOCUMENT', 'EDIT_DOCUMENT', 'UPDATE_DOC_STATUS', 'ARCHIVE_DOCUMENT')
              AND documentID IN (${placeholders})
            GROUP BY documentID`,
            internalIDs
          );

          // Build edit count map keyed by docID string
          editCounts.forEach(row => {
            if (row.documentID) {
              const docID = docInternalIDs.find(d => d.id === row.documentID)?.docID;
              if (docID) editCountMap[docID] = row.editCount;
            }
          });
        }
      }

      // Add edit counts to documents
      documents.forEach(doc => {
        doc.timesEdited = editCountMap[doc.docID] || 0;
        doc.hasFile = doc.fileUpload ? 'Yes' : 'No';
        doc.receivedBy = doc.receivedByUserName || doc.receivedByName || 'N/A';
        doc.sender = doc.nameSender || 'N/A';
      });

      // Debug: Log first document to verify fields
      if (documents.length > 0) {
        console.log('Sample document from report:', {
          docID: documents[0].docID,
          referenCode: documents[0].referenCode,
          docDescription: documents[0].docDescription,
          subjects: documents[0].subjects
        });
      }

      // Generate observations using the new module
      const observations = generateDocumentObservations({
        totalDocuments,
        statusCounts,
        typeCounts,
        typeStatusMatrix,
        documents,
        startDate,
        endDate,
        selectedTypes: documentTypes || [],
        selectedStatuses: statuses || []
      });

      // Prepare summary
      const summary = {
        total: totalDocuments,
        byStatus: statusCounts.reduce((acc, item) => {
          acc[item.docStatus || 'Unknown'] = item.count;
          return acc;
        }, {}),
        byType: typeCounts.reduce((acc, item) => {
          acc[item.docType || 'Unknown'] = item.count;
          return acc;
        }, {})
      };

      connection.release();

      res.json({
        success: true,
        report: {
          metadata: {
            startDate,
            endDate,
            generatedDate: new Date().toISOString(),
            generatedBy: user.name,
            userRole: user.accessRole,
            departmentName: user.departmentName || 'EDPS Office',
            filters: {
              documentTypes: documentTypes && documentTypes.length > 0 ? documentTypes : 'All',
              statuses: statuses && statuses.length > 0 ? statuses : 'All'
            }
          },
          summary,
          observations,
          documents,
          typeStatusMatrix
        }
      });

    } catch (error) {
      connection.release();
      throw error;
    }

  } catch (err) {
    console.error('Generate document report error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Export Document Report as CSV
// ---------------------------------------------------------------------------
app.post('/reports/documents/export-csv', async (req, res) => {
  try {
    const { documents, metadata } = req.body;

    if (!documents || !Array.isArray(documents)) {
      return res.status(400).json({ error: 'Documents array is required' });
    }

    // CSV headers
    const headers = [
      'Document ID',
      'Reference Code',
      'Subject',
      'Document Type',
      'Sender Name',
      'Received By',
      'Description',
      'Status',
      'Document Date',
      'Date Received'
    ];

    // Helper function to escape CSV values
    const escapeCSV = (value) => {
      if (value === null || value === undefined) return '';
      const str = String(value);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // Helper function to format date
    const formatDate = (dateString) => {
      if (!dateString) return '—';
      try {
        return new Date(dateString).toLocaleDateString('en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        });
      } catch (e) {
        return '—';
      }
    };

    // Build CSV content
    let csvContent = headers.join(',') + '\n';

    documents.forEach(doc => {
      const row = [
        escapeCSV(doc.docID),
        escapeCSV(doc.referenCode || '—'),
        escapeCSV(doc.subjects || '—'),
        escapeCSV(doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : '—'),
        escapeCSV(doc.nameSender || '—'),
        escapeCSV(doc.receivedBy || '—'),
        escapeCSV(doc.docDescription || '—'),
        escapeCSV(doc.docStatus || '—'),
        formatDate(doc.datePassed),
        formatDate(doc.dateReceived)
      ];
      csvContent += row.join(',') + '\n';
    });

    // Set response headers for CSV download
    const filename = `document-report-${metadata?.startDate || 'export'}-to-${metadata?.endDate || 'export'}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);

  } catch (err) {
    console.error('Export CSV error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Generate Property Report
// ---------------------------------------------------------------------------
app.post('/reports/properties/generate', async (req, res) => {
  try {
    const { reportType, startDate, endDate, year, statuses, userID, documentTypes } = req.body;
    const employeeIDs = req.body.employeeIDs && req.body.employeeIDs.length > 0
      ? req.body.employeeIDs.map(id => parseInt(id, 10)).filter(id => !isNaN(id))
      : [];
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];

    // Validate required fields based on report type
    if (reportType === 'customRange') {
      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start date and end date are required for custom range reports' });
      }
    } else if (reportType === 'annualReport') {
      if (!year) {
        return res.status(400).json({ error: 'Year is required for annual reports' });
      }
    } else {
      return res.status(400).json({ error: 'Invalid report type' });
    }

    if (!userID) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const connection = await pool.getConnection();

    try {
      // Get user info for report metadata
      const [userRows] = await connection.query(
        'SELECT name, accessRole, departmentID FROM users WHERE id = ?',
        [userID]
      );

      if (userRows.length === 0) {
        connection.release();
        return res.status(400).json({ error: 'User not found' });
      }

      const user = userRows[0];

      // Get department name
      const [deptRows] = await connection.query(
        'SELECT departmentName FROM departments WHERE id = ?',
        [userDepartmentID || user.departmentID]
      );
      const departmentName = deptRows.length > 0 ? deptRows[0].departmentName : 'Unknown Department';

      // Build WHERE clause for filtering
      let whereClause = 'WHERE 1=1';
      const queryParams = [];

      // Add department filter
      const effectiveDeptID = userDepartmentID || user.departmentID;
      if (effectiveDeptID) {
        whereClause += ' AND p.departmentID = ?';
        queryParams.push(effectiveDeptID);
      }

      // Add date range filter based on report type
      if (reportType === 'customRange') {
        whereClause += ' AND p.dateAcquired BETWEEN ? AND ?';
        queryParams.push(startDate, endDate);
      } else if (reportType === 'annualReport') {
        whereClause += ' AND YEAR(p.dateAcquired) = ?';
        queryParams.push(year);
      }

      // Add status filter if specified
      if (statuses && statuses.length > 0) {
        whereClause += ' AND p.status IN (?)';
        queryParams.push(statuses);
      }

      // Add employee filter if specified
      if (employeeIDs && employeeIDs.length > 0) {
        whereClause += ' AND p.endEmployeeInternalID IN (?)';
        queryParams.push(employeeIDs);
      }

      // Get all properties with end user information (PAR items)
      // Exclude version history (propertyID containing '-v')
      let properties = [];
      const includePAR = !documentTypes || documentTypes.length === 0 || documentTypes.includes('PAR');
      
      if (includePAR) {
        const parWhereClause = whereClause + " AND p.propertyID NOT LIKE '%-v%'";
        const [parResults] = await connection.query(
          `SELECT 
            p.*,
            CONCAT(e.firstName, ' ', e.lastName) as endUserName,
            e.position as endUserPosition
          FROM properties p
          LEFT JOIN employeemanagement e ON p.endEmployeeInternalID = e.id
          ${parWhereClause}
          ORDER BY p.dateAcquired DESC, p.propertyID`,
          queryParams
        );
        properties = parResults;
      }

      // Get all ICS items (separate table)
      // Exclude version history (icsID containing '-v')
      let icsItems = [];
      const includeICS = !documentTypes || documentTypes.length === 0 || documentTypes.includes('ICS');
      
      if (includeICS) {
        let icsQuery = `
          SELECT 
            i.id,
            i.propertyName,
            i.status,
            i.quantity,
            i.unit,
            i.unitCost,
            i.totalCost,
            i.descriptions,
            i.inventoryItemNumber,
            i.estimatedUsefulLife,
            i.createdAt,
            i.updatedAt,
            i.filetype,
            CONCAT(e.firstName, ' ', e.lastName) as endUserName,
            e.position as endUserPosition
          FROM ics i
          LEFT JOIN employeemanagement e ON i.endUserInternalID = e.id
          WHERE 1=1 AND (i.icsID NOT REGEXP '-v[0-9]+$' OR i.icsID IS NULL)
        `;
        const icsParams = [];
        
        // Add department filter for ICS
        if (effectiveDeptID) {
          icsQuery += ' AND e.departmentID = ?';
          icsParams.push(effectiveDeptID);
        }

        // Add date range filter for ICS based on report type
        if (reportType === 'customRange') {
          icsQuery += ' AND DATE(i.createdAt) BETWEEN ? AND ?';
          icsParams.push(startDate, endDate);
        } else if (reportType === 'annualReport') {
          icsQuery += ' AND YEAR(i.createdAt) = ?';
          icsParams.push(year);
        }

        // Add employee filter for ICS if specified
        if (employeeIDs && employeeIDs.length > 0) {
          icsQuery += ' AND i.endUserInternalID IN (?)';
          icsParams.push(employeeIDs);
        }
        
        // Add status filter for ICS if specified
        if (statuses && statuses.length > 0) {
          icsQuery += ' AND i.status IN (?)';
          icsParams.push(statuses);
        }
        
        icsQuery += ' ORDER BY i.createdAt DESC';
        
        const [icsResults] = await connection.query(icsQuery, icsParams);
        icsItems = icsResults;
      }

      // Calculate days in current status for each property
      const propertiesWithDays = properties.map(prop => ({
        ...prop,
        daysInCurrentStatus: calculateDaysInStatus(prop.updatedAt || prop.createdAt)
      }));

      // Calculate days for ICS items
      const icsItemsWithDays = icsItems.map(item => ({
        ...item,
        daysInCurrentStatus: calculateDaysInStatus(item.updatedAt || item.createdAt)
      }));

      // Get total count
      const totalProperties = propertiesWithDays.length;
      const totalICS = icsItemsWithDays.length;
      const totalItems = totalProperties + totalICS;

      // Get counts by status for properties (exclude version history)
      let statusCounts = [];
      if (includePAR) {
        const parWhereClause = whereClause + " AND p.propertyID NOT LIKE '%-v%'";
        const [parStatusCounts] = await connection.query(
          `SELECT 
            status,
            COUNT(*) as count
          FROM properties p
          ${parWhereClause}
          GROUP BY status
          ORDER BY count DESC`,
          queryParams
        );
        statusCounts = parStatusCounts;
      }

      // Get counts by status for ICS (exclude version history)
      let icsStatusCounts = [];
      if (includeICS) {
        let icsStatusQuery = `
          SELECT 
            i.status,
            COUNT(*) as count
          FROM ics i
          LEFT JOIN employeemanagement e ON i.endUserInternalID = e.id
          WHERE 1=1 AND (i.icsID NOT REGEXP '-v[0-9]+$' OR i.icsID IS NULL)
        `;
        const icsStatusParams = [];
        
        // Add department filter
        if (effectiveDeptID) {
          icsStatusQuery += ' AND e.departmentID = ?';
          icsStatusParams.push(effectiveDeptID);
        }

        // Add date range filter for ICS status counts based on report type
        if (reportType === 'customRange') {
          icsStatusQuery += ' AND DATE(i.createdAt) BETWEEN ? AND ?';
          icsStatusParams.push(startDate, endDate);
        } else if (reportType === 'annualReport') {
          icsStatusQuery += ' AND YEAR(i.createdAt) = ?';
          icsStatusParams.push(year);
        }

        // Add employee filter for ICS status counts
        if (employeeIDs && employeeIDs.length > 0) {
          icsStatusQuery += ' AND i.endUserInternalID IN (?)';
          icsStatusParams.push(employeeIDs);
        }

        // Add status filter for ICS status counts
        if (statuses && statuses.length > 0) {
          icsStatusQuery += ' AND i.status IN (?)';
          icsStatusParams.push(statuses);
        }
        
        icsStatusQuery += ' GROUP BY i.status ORDER BY count DESC';
        
        const [icsResults] = await connection.query(icsStatusQuery, icsStatusParams);
        icsStatusCounts = icsResults;
      }

      // Combine status counts
      const combinedStatusMap = {};
      statusCounts.forEach(item => {
        const status = item.status || 'Unknown';
        combinedStatusMap[status] = (combinedStatusMap[status] || 0) + item.count;
      });
      icsStatusCounts.forEach(item => {
        const status = item.status || 'Unknown';
        combinedStatusMap[status] = (combinedStatusMap[status] || 0) + item.count;
      });

      const combinedStatusCounts = Object.entries(combinedStatusMap).map(([status, count]) => ({
        status,
        count
      })).sort((a, b) => b.count - a.count);

      // Separate ICS and PAR properties (from properties table)
      // Properties with parNo are PAR, without are also considered PAR in properties table
      const parProperties = propertiesWithDays; // All items in properties table are PAR
      const icsProperties = icsItemsWithDays; // All items FROM ics table

      // Import observations generator
      let observations = [];
      let parObservations = [];
      let icsObservations = [];
      
      // Determine which observation generator to use based on document types
      const isICSOnly = documentTypes && documentTypes.length === 1 && documentTypes[0] === 'ICS';
      const isPAROnly = documentTypes && documentTypes.length === 1 && documentTypes[0] === 'PAR';
      const isBoth = !documentTypes || documentTypes.length === 0 || (documentTypes.includes('PAR') && documentTypes.includes('ICS'));
      
      if (isICSOnly) {
        // Use ICS-specific observations
        const { generateICSObservations } = await import('./icsReportObservations.js');
        observations = generateICSObservations({
          totalICS: totalICS,
          statusCounts: icsStatusCounts,
          icsItems: icsItemsWithDays,
          startDate: reportType === 'customRange' ? startDate : `${year}-01-01`,
          endDate: reportType === 'customRange' ? endDate : `${year}-12-31`,
          selectedStatuses: statuses || [],
          employeeID: employeeIDs ? employeeIDs.join(',') : ''
        });
      } else if (isPAROnly) {
        // Use PAR-specific observations
        const { generatePropertyObservations } = await import('./propertyReportObservations.js');
        observations = generatePropertyObservations({
          totalProperties: totalProperties,
          statusCounts: statusCounts,
          properties: propertiesWithDays,
          icsProperties: [],
          parProperties: propertiesWithDays,
          startDate: reportType === 'customRange' ? startDate : `${year}-01-01`,
          endDate: reportType === 'customRange' ? endDate : `${year}-12-31`,
          selectedStatuses: statuses || [],
          employeeID: employeeIDs ? employeeIDs.join(',') : ''
        });
      } else if (isBoth) {
        // Generate separate observations for PAR and ICS
        const { generatePropertyObservations } = await import('./propertyReportObservations.js');
        const { generateICSObservations } = await import('./icsReportObservations.js');
        
        // Generate PAR observations if there are PAR properties
        if (totalProperties > 0) {
          parObservations = generatePropertyObservations({
            totalProperties: totalProperties,
            statusCounts: statusCounts,
            properties: propertiesWithDays,
            icsProperties: [],
            parProperties: propertiesWithDays,
            startDate: reportType === 'customRange' ? startDate : `${year}-01-01`,
            endDate: reportType === 'customRange' ? endDate : `${year}-12-31`,
            selectedStatuses: statuses || [],
            employeeID: employeeIDs ? employeeIDs.join(',') : ''
          });
        }
        
        // Generate ICS observations if there are ICS items
        if (totalICS > 0) {
          icsObservations = generateICSObservations({
            totalICS: totalICS,
            statusCounts: icsStatusCounts,
            icsItems: icsItemsWithDays,
            startDate: reportType === 'customRange' ? startDate : `${year}-01-01`,
            endDate: reportType === 'customRange' ? endDate : `${year}-12-31`,
            selectedStatuses: statuses || [],
            employeeID: employeeIDs ? employeeIDs.join(',') : ''
          });
        }
        
        // Keep observations empty for combined reports (will use separate arrays)
        observations = [];
      }

      // Prepare summary
      const summary = {
        total: totalItems,
        icsCount: icsProperties.length,
        parCount: parProperties.length,
        byStatus: combinedStatusMap
      };

      connection.release();

      // Get employee names for metadata if specific employees are selected
      let employeeNames = 'All Employees';
      if (employeeIDs && employeeIDs.length > 0) {
        const [employeeRows] = await connection.query(
          'SELECT CONCAT(firstName, " ", lastName) as fullName FROM employeemanagement WHERE id IN (?)',
          [employeeIDs]
        );
        employeeNames = employeeRows.map(emp => emp.fullName).join(', ');
      }

      res.json({
        success: true,
        report: {
          metadata: {
            reportType,
            startDate: reportType === 'customRange' ? startDate : `${year}-01-01`,
            endDate: reportType === 'customRange' ? endDate : `${year}-12-31`,
            year: reportType === 'annualReport' ? year : null,
            generatedDate: new Date().toISOString(),
            generatedBy: user.name,
            userRole: user.accessRole,
            departmentName,
            employeeFilter: (employeeIDs && employeeIDs.length > 0) ? employeeIDs.join(',') : 'All Employees',
            employeeNames: employeeNames,
            documentTypes: documentTypes && documentTypes.length > 0 ? documentTypes : ['PAR', 'ICS'],
            filters: {
              statuses: statuses && statuses.length > 0 ? statuses : 'All'
            }
          },
          summary,
          observations,
          parObservations,
          icsObservations,
          properties: propertiesWithDays,
          icsItems: icsItemsWithDays,
          icsProperties,
          parProperties,
          statusCounts: combinedStatusCounts
        }
      });

    } catch (error) {
      connection.release();
      throw error;
    }

  } catch (err) {
    console.error('Generate property report error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// Helper function for calculating days in status
function calculateDaysInStatus(dateString) {
  if (!dateString) return 0;
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

// ---------------------------------------------------------------------------
// Export Property Report as CSV
// ---------------------------------------------------------------------------
app.post('/reports/properties/export-csv', async (req, res) => {
  try {
    const { properties, icsItems, metadata } = req.body;

    if ((!properties || !Array.isArray(properties)) && (!icsItems || !Array.isArray(icsItems))) {
      return res.status(400).json({ error: 'Properties or ICS items array is required' });
    }

    // Helper function to escape CSV values
    const escapeCSV = (value) => {
      if (value === null || value === undefined) return '';
      const str = String(value);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // Helper function to format date
    const formatDate = (dateString) => {
      if (!dateString) return 'N/A';
      try {
        return new Date(dateString).toLocaleDateString('en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        });
      } catch (e) {
        return 'N/A';
      }
    };

    // Helper function to format currency without special characters
    const formatCurrency = (amount) => {
      if (!amount) return 'PHP 0.00';
      return `PHP ${parseFloat(amount).toFixed(2)}`;
    };

    let csvContent = '';

    // PAR Properties Section
    if (properties && properties.length > 0) {
      csvContent += 'PAR PROPERTIES\n';
      const parHeaders = [
        'Property ID',
        'Property Name',
        'PAR No',
        'Description',
        'Serial No',
        'Unit Cost',
        'Supplier',
        'Status',
        'Est. Usage Life (Years)',
        'Date Acquired',
        'End User',
        'End User Position',
        'Unit',
        'PO No',
        'Invoice No'
      ];
      csvContent += parHeaders.join(',') + '\n';

      properties.forEach(prop => {
        const row = [
          escapeCSV(prop.propertyID),
          escapeCSV(prop.propertyName || 'N/A'),
          escapeCSV(prop.parNo || 'N/A'),
          escapeCSV(prop.description || 'N/A'),
          escapeCSV(prop.serialNo || 'N/A'),
          escapeCSV(prop.unitCost ? formatCurrency(prop.unitCost) : 'N/A'),
          escapeCSV(prop.supplier || 'N/A'),
          escapeCSV(prop.status || 'N/A'),
          escapeCSV(prop.estUsageLife || 'N/A'),
          formatDate(prop.dateAcquired),
          escapeCSV(prop.endUserName || 'N/A'),
          escapeCSV(prop.endUserPosition || 'N/A'),
          escapeCSV(prop.unit || 'N/A'),
          escapeCSV(prop.poNo || 'N/A'),
          escapeCSV(prop.invoiceNo || 'N/A')
        ];
        csvContent += row.join(',') + '\n';
      });
      csvContent += '\n';
    }

    // ICS Items Section
    if (icsItems && icsItems.length > 0) {
      csvContent += 'ICS ITEMS\n';
      const icsHeaders = [
        'ID',
        'Property Name',
        'Status',
        'Quantity',
        'Unit',
        'Unit Cost',
        'Total Cost',
        'Description',
        'Inventory Item Number',
        'Estimated Useful Life (Years)',
        'Date Created'
      ];
      csvContent += icsHeaders.join(',') + '\n';

      icsItems.forEach(item => {
        const row = [
          escapeCSV(item.id),
          escapeCSV(item.propertyName || 'N/A'),
          escapeCSV(item.status || 'N/A'),
          escapeCSV(item.quantity || 'N/A'),
          escapeCSV(item.unit || 'N/A'),
          escapeCSV(item.unitCost ? formatCurrency(item.unitCost) : 'N/A'),
          escapeCSV(item.totalCost ? formatCurrency(item.totalCost) : 'N/A'),
          escapeCSV(item.descriptions || 'N/A'),
          escapeCSV(item.inventoryItemNumber || 'N/A'),
          escapeCSV(item.estimatedUsefulLife || 'N/A'),
          formatDate(item.createdAt)
        ];
        csvContent += row.join(',') + '\n';
      });
    }

    // Set response headers for CSV download with proper UTF-8 encoding
    const filename = `property-report-${metadata?.startDate || 'export'}-to-${metadata?.endDate || 'export'}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    // Add BOM for proper UTF-8 encoding in Excel
    const BOM = '\uFEFF';
    res.send(BOM + csvContent);

  } catch (err) {
    console.error('Export property CSV error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Generate Supplies Report
// ---------------------------------------------------------------------------
app.post('/reports/supplies/generate', async (req, res) => {
  try {
    const { categories, userID } = req.body;
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];

    if (!userDepartmentID) {
      return res.status(400).json({ error: 'Department ID is required' });
    }

    if (!userID) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const connection = await pool.getConnection();

    try {
      // Get user info for report metadata
      const [userRows] = await connection.query(
        'SELECT name, accessRole, departmentID FROM users WHERE id = ?',
        [userID]
      );

      if (userRows.length === 0) {
        connection.release();
        return res.status(400).json({ error: 'User not found' });
      }

      const user = userRows[0];

      // Get department info
      const [deptRows] = await connection.query(
        'SELECT departmentName, departmentCode FROM departments WHERE id = ?',
        [userDepartmentID]
      );

      const departmentInfo = deptRows.length > 0 ? deptRows[0] : { departmentName: 'Unknown', departmentCode: '' };

      // Build WHERE clause for filtering
      let whereClause = 'WHERE departmentID = ?';
      const queryParams = [userDepartmentID];

      // Add category filter if specified
      if (categories && categories.length > 0) {
        whereClause += ' AND category IN (?)';
        queryParams.push(categories);
      }

      // Get all supplies for the department
      const [supplies] = await connection.query(
        `SELECT 
          id,
          supplyDescription,
          category,
          unit,
          quantity,
          createdAt,
          updatedAt
        FROM supplies
        ${whereClause}
        ORDER BY category, supplyDescription`,
        queryParams
      );

      // Get supply issuance data for the department
      const [issuances] = await connection.query(
        `SELECT 
          si.id,
          si.supplyDescription,
          si.category,
          si.quantity,
          si.issuanceDate,
          e.employeeID,
          CONCAT(e.firstName, ' ', e.lastName) as employeeName
        FROM supply_issuance si
        LEFT JOIN employeemanagement e ON si.employeeInternalID = e.id
        WHERE si.departmentID = ?
        ORDER BY si.issuanceDate DESC`,
        [userDepartmentID]
      );

      // Get total count
      const totalSupplies = supplies.length;

      // Get counts by category
      const categoryMap = {};
      supplies.forEach(supply => {
        const cat = supply.category || 'Uncategorized';
        if (!categoryMap[cat]) {
          categoryMap[cat] = { count: 0, totalQuantity: 0 };
        }
        categoryMap[cat].count++;
        categoryMap[cat].totalQuantity += supply.quantity || 0;
      });

      const categoryCounts = Object.keys(categoryMap).map(cat => ({
        category: cat,
        count: categoryMap[cat].count,
        totalQuantity: categoryMap[cat].totalQuantity
      }));

      // Calculate total quantity
      const totalQuantity = supplies.reduce((sum, s) => sum + (s.quantity || 0), 0);

      // Find low stock items (quantity < 10)
      const lowStockItems = supplies.filter(s => s.quantity < 10 && s.quantity > 0);

      // Find out of stock items (quantity = 0)
      const outOfStockItems = supplies.filter(s => s.quantity === 0);

      // Calculate issuance statistics
      const totalIssuances = issuances.length;
      const totalIssuedQuantity = issuances.reduce((sum, i) => sum + (i.quantity || 0), 0);

      // Get most issued categories
      const issuanceByCategory = {};
      issuances.forEach(issuance => {
        const cat = issuance.category || 'Uncategorized';
        if (!issuanceByCategory[cat]) {
          issuanceByCategory[cat] = { count: 0, totalQuantity: 0 };
        }
        issuanceByCategory[cat].count++;
        issuanceByCategory[cat].totalQuantity += issuance.quantity || 0;
      });

      // Generate observations
      const observations = [];
      
      // Low quantity observations
      if (lowStockItems.length > 0) {
        observations.push(`${lowStockItems.length} supply item${lowStockItems.length > 1 ? 's have' : ' has'} low stock (less than 10 units) and may require restocking soon.`);
        
        // List specific low stock items
        const criticalItems = lowStockItems.filter(s => s.quantity <= 5);
        if (criticalItems.length > 0) {
          const itemNames = criticalItems.slice(0, 3).map(s => `"${s.supplyDescription}" (${s.quantity} ${s.unit})`).join(', ');
          observations.push(`Critical low stock items include: ${itemNames}${criticalItems.length > 3 ? ` and ${criticalItems.length - 3} more` : ''}.`);
        }
      }

      if (outOfStockItems.length > 0) {
        observations.push(`${outOfStockItems.length} supply item${outOfStockItems.length > 1 ? 's are' : ' is'} currently out of stock (0 units) and need${outOfStockItems.length === 1 ? 's' : ''} immediate attention.`);
      }

      // Issuance observations
      if (totalIssuances > 0) {
        observations.push(`A total of ${totalIssuances} supply issuance${totalIssuances > 1 ? 's have' : ' has'} been recorded, distributing ${totalIssuedQuantity} units to employees.`);
        
        // Most issued category
        const issuanceCats = Object.keys(issuanceByCategory);
        if (issuanceCats.length > 0) {
          const topIssuedCategory = issuanceCats.reduce((max, cat) => 
            issuanceByCategory[cat].totalQuantity > (issuanceByCategory[max]?.totalQuantity || 0) ? cat : max
          , issuanceCats[0]);
          
          observations.push(`The "${topIssuedCategory}" category has the highest issuance activity with ${issuanceByCategory[topIssuedCategory].totalQuantity} units issued across ${issuanceByCategory[topIssuedCategory].count} transaction${issuanceByCategory[topIssuedCategory].count > 1 ? 's' : ''}.`);
        }
      } else {
        observations.push('No supply issuances have been recorded for this department yet.');
      }

      // General inventory observations
      if (totalSupplies > 0) {
        observations.push(`The department currently maintains ${totalSupplies} supply item${totalSupplies > 1 ? 's' : ''} across ${categoryCounts.length} categor${categoryCounts.length > 1 ? 'ies' : 'y'} with a total inventory of ${totalQuantity} units.`);
      } else {
        observations.push('No supplies are currently tracked for this department.');
      }

      connection.release();

      res.json({
        success: true,
        report: {
          metadata: {
            generatedDate: new Date().toISOString(),
            generatedBy: user.name,
            userRole: user.accessRole,
            departmentID: userDepartmentID,
            departmentName: departmentInfo.departmentName,
            departmentCode: departmentInfo.departmentCode
          },
          observations,
          supplies,
          issuances,
          categoryCounts,
          summary: {
            totalSupplies,
            totalQuantity,
            lowStockCount: lowStockItems.length,
            outOfStockCount: outOfStockItems.length,
            totalIssuances,
            totalIssuedQuantity
          }
        }
      });

    } catch (error) {
      connection.release();
      throw error;
    }

  } catch (err) {
    console.error('Generate supplies report error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Export Supplies Report as CSV
// ---------------------------------------------------------------------------
app.post('/reports/supplies/export-csv', async (req, res) => {
  try {
    const { supplies, metadata } = req.body;

    if (!supplies || !metadata) {
      return res.status(400).json({ error: 'Supplies data and metadata are required' });
    }

    // Create CSV header
    const headers = ['Category', 'Description', 'Quantity', 'Unit'];
    
    // Create CSV rows
    const rows = supplies.map(supply => {
      return [
        supply.category || '',
        supply.supplyDescription || '',
        supply.quantity || 0,
        supply.unit || ''
      ];
    });

    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    // Set response headers for CSV download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="Supplies_Report_${metadata.departmentCode}_${new Date().toISOString().split('T')[0]}.csv"`);
    
    res.send(csvContent);
  } catch (err) {
    console.error('Export supplies CSV error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Health check endpoint
// ---------------------------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({ status: 'Server is running' });
});

// ---------------------------------------------------------------------------
// Create new user
// ---------------------------------------------------------------------------
app.post('/users', async (req, res) => {
  try {
    const { username, password, employeeID, accessRole, departmentID } = req.body;
    const actorRole = req.headers['x-user-role'];
    const actorDepartmentID = req.headers['x-department-id'];

    if (!username || !password || !employeeID) {
      return res.status(400).json({ error: 'Username, password, and employeeID are required' });
    }

    if (!ALLOWED_ROLES.includes(accessRole)) {
      return res.status(400).json({ error: 'Invalid access role' });
    }

    // Determine which department to use
    let targetDepartmentID = departmentID || actorDepartmentID || 1;
    
    // If not superadmin, force their own department
    if (actorRole !== 'superadmin') {
      targetDepartmentID = actorDepartmentID || 1;
    }

    const passwordHash = await hashPassword(password);

    const connection = await pool.getConnection();

    // Get employee internal ID
    const [employees] = await connection.query(
      'SELECT id, employeeID, firstName, lastName FROM employeemanagement WHERE employeeID = ?',
      [employeeID]
    );

    if (employees.length === 0) {
      connection.release();
      return res.status(400).json({ error: 'Employee ID does not exist. Please create the employee first.' });
    }

    const employeeInternalID = employees[0].id;

    // Check if username already exists
    const [existingUsers] = await connection.query(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (existingUsers.length > 0) {
      connection.release();
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Check if employee already has an account
    const [existingUsersByEmployee] = await connection.query(
      'SELECT id FROM users WHERE employeeInternalID = ?',
      [employeeInternalID]
    );

    if (existingUsersByEmployee.length > 0) {
      connection.release();
      return res.status(400).json({ error: 'This employee already has an account' });
    }

    const employeeName = `${capitalizeName(employees[0].firstName)} ${capitalizeName(employees[0].lastName)}`;

    // Insert new user with departmentID
    await connection.query(
      `INSERT INTO users (username, passwordHash, name, employeeInternalID, departmentID, accessRole, userStatus, requirePasswordChange) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [username, passwordHash, employeeName, employeeInternalID, targetDepartmentID, accessRole, 'Active', 1]
    );

    const [newUsers] = await connection.query(
      'SELECT id as userID, username, name, employeeInternalID, departmentID, accessRole, lastLogin FROM users WHERE username = ?',
      [username]
    );
    connection.release();

    const createdUserID = newUsers[0]?.userID;
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id'] || createdUserID;
    await logUserAction(actorUserID, 'ADD_USER', { 
      affectedUserID: createdUserID,
      employeeID: employeeInternalID 
    });

    res.status(201).json({
      success: true,
      user: newUsers[0],
    });
  } catch (error) {
    console.error('Create user error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Username or Employee ID already exists' });
    } else {
      res.status(500).json({ error: 'Server error' });
    }
  }
});

// ---------------------------------------------------------------------------
// Update existing user
// ---------------------------------------------------------------------------
app.put('/users/:userID', async (req, res) => {
  try {
    const { userID } = req.params;
    const { username, accessRole } = req.body;

    if (!username || !accessRole) {
      return res.status(400).json({ error: 'Username and access role are required' });
    }

    if (!ALLOWED_ROLES.includes(accessRole)) {
      return res.status(400).json({ error: 'Invalid access role' });
    }

    const connection = await pool.getConnection();

    // Get user and employee information
    const [users] = await connection.query(
      `SELECT u.id, u.username, u.employeeInternalID, e.employeeID, e.firstName, e.lastName
       FROM users u
       LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
       WHERE u.id = ?`,
      [userID]
    );

    if (users.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];
    const employeeName = user.firstName && user.lastName ? `${capitalizeName(user.firstName)} ${capitalizeName(user.lastName)}` : user.username;
    const employeeIDText = user.employeeID ? ` (${user.employeeID})` : '';

    const [existing] = await connection.query('SELECT id FROM users WHERE username = ? AND id != ?', [username, userID]);
    if (existing.length > 0) {
      connection.release();
      return res.status(400).json({ error: 'Username already in use' });
    }

    await connection.query('UPDATE users SET username = ?, accessRole = ? WHERE id = ?', [username, accessRole, userID]);
    connection.release();

    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id'] || userID;
    await logUserAction(actorUserID, 'EDIT_USER', { 
      affectedUserID: parseInt(userID),
      employeeID: user.employeeInternalID 
    });

    res.json({ success: true, message: 'User updated' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Reset password
// ---------------------------------------------------------------------------
app.put('/users/:userID/reset-password', async (req, res) => {
  try {
    const { userID } = req.params;
    const { newPassword } = req.body;

    const passwordToSet = newPassword && typeof newPassword === 'string' ? newPassword : 'Temp1234';
    const passwordHash = await hashPassword(passwordToSet);

    const connection = await pool.getConnection();
    
    // Get employee information for logging
    const [users] = await connection.query(
      'SELECT employeeInternalID FROM users WHERE id = ?',
      [userID]
    );
    
    const employeeInternalID = users.length > 0 ? users[0].employeeInternalID : null;
    
    // Update password and set requirePasswordChange flag (use 'id' column, not 'userID')
    await connection.query(
      'UPDATE users SET passwordHash = ?, requirePasswordChange = 1 WHERE id = ?',
      [passwordHash, userID]
    );
    
    connection.release();

    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id'] || userID;
    await logUserAction(actorUserID, 'RESET_PASSWORD', { 
      affectedUserID: parseInt(userID),
      employeeID: employeeInternalID 
    });

    res.json({ success: true, message: 'Password reset', newPassword: passwordToSet });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Set password for new user (first login)
// ---------------------------------------------------------------------------
app.post('/set-password', async (req, res) => {
  try {
    const { userID, password } = req.body;

    if (!userID || !password) {
      return res.status(400).json({ error: 'UserID and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    // Validate special character requirement
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      return res.status(400).json({ error: 'Password must contain at least one special character' });
    }

    const passwordHash = await hashPassword(password);

    const connection = await pool.getConnection();
    
    try {
      // Check if user exists and get department info
      const [users] = await connection.query(
        `SELECT u.id as userID, u.username, u.name, u.accessRole, u.departmentID, u.employeeInternalID,
                d.departmentName, d.departmentCode
         FROM users u
         LEFT JOIN departments d ON u.departmentID = d.id
         WHERE u.id = ?`,
        [userID]
      );

      if (users.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'User not found' });
      }

      const user = users[0];

      // Update password and clear requirePasswordChange flag, set lastLogin
      await connection.query(
        'UPDATE users SET passwordHash = ?, requirePasswordChange = 0, lastLogin = NOW() WHERE id = ?',
        [passwordHash, userID]
      );

      connection.release();

      // Log the action
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      await logUserAction(userID, 'SET_PASSWORD', {}, `Set new password for account`);

      res.json({
        success: true,
        message: 'Password set successfully',
        userID: user.userID,
        user: {
          userID: user.userID,
          username: user.username,
          name: user.name,
          accessRole: user.accessRole,
          departmentID: user.departmentID,
          departmentName: user.departmentName,
          departmentCode: user.departmentCode,
          employeeInternalID: user.employeeInternalID
        }
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (error) {
    console.error('Set password error:', error);
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Toggle user account status
// ---------------------------------------------------------------------------
app.put('/users/:userID/toggle-status', async (req, res) => {
  try {
    const { userID } = req.params;
    const { updateEmployeeStatus = true } = req.body; // Default to true for backward compatibility

    const connection = await pool.getConnection();
    
    // Get user info along with employee status and name
    const [users] = await connection.query(
      `SELECT u.id, u.userStatus, u.username, u.accessRole, u.employeeInternalID, u.name,
              e.employeeStatus, e.employeeID, e.firstName, e.lastName
       FROM users u
       LEFT JOIN employeemanagement e ON u.employeeInternalID = e.id
       WHERE u.id = ?`, 
      [userID]
    );
    
    if (users.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];
    const current = user.userStatus;
    const username = user.username;
    const newStatus = current === 'Active' ? 'Inactive' : 'Active';

    // Prevent deactivation of System Admin
    const isSystemAdmin = 
      user.name === 'System Admin' || 
      user.username === 'admin' || 
      (user.accessRole === 'admin' && user.employeeID === '00-0000-0000');
    
    if (newStatus === 'Inactive' && isSystemAdmin) {
      connection.release();
      return res.status(403).json({ 
        error: 'Cannot deactivate the System Admin account. This account is protected.' 
      });
    }

    // Check if trying to reactivate from Accounts page when employee is also deactivated
    // If employee is Inactive and user is trying to activate from Accounts page,
    // it means the deactivation happened from Employees page (which deactivates both)
    if (newStatus === 'Active' && !updateEmployeeStatus && user.employeeStatus === 'Inactive') {
      connection.release();
      return res.status(403).json({ 
        error: 'This account was deactivated from the Employees page and can only be reactivated there.' 
      });
    }

    // Check if department is active before allowing account activation
    if (newStatus === 'Active' && user.employeeInternalID) {
      const [empDept] = await connection.query(
        `SELECT e.departmentID, d.isActive, d.departmentName 
         FROM employeemanagement e
         JOIN departments d ON e.departmentID = d.id
         WHERE e.id = ?`,
        [user.employeeInternalID]
      );
      
      if (empDept.length > 0 && empDept[0].isActive === 0) {
        connection.release();
        return res.status(403).json({ 
          error: `Cannot activate account. The department "${empDept[0].departmentName}" is currently deactivated. Please activate the department first.` 
        });
      }
    }

    // Update user status
    await connection.query('UPDATE users SET userStatus = ? WHERE id = ?', [newStatus, userID]);

    // Only update employee status if updateEmployeeStatus is true (from Employees page)
    // When called from Accounts page, updateEmployeeStatus will be false
    if (updateEmployeeStatus && user.employeeInternalID) {
      const newEmployeeStatus = newStatus === 'Active' ? 'Active' : 'Inactive';
      await connection.query(
        'UPDATE employeemanagement SET employeeStatus = ? WHERE id = ?',
        [newEmployeeStatus, user.employeeInternalID]
      );
      console.log(`[Toggle User Status] Also updated employee status to ${newEmployeeStatus}`);
    } else {
      console.log(`[Toggle User Status] Skipped employee status update (updateEmployeeStatus=${updateEmployeeStatus})`);
    }

    connection.release();

    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id']; // The logged-in user who performed the action
    
    if (!actorUserID) {
      console.error('[TOGGLE_USER_STATUS] Missing x-user-id header - cannot log action');
      return res.status(400).json({ error: 'Missing actor user ID' });
    }
    
    // Log the action with employeeID and affectedUserID
    // actorUserID = the person who performed the action (e.g., superadmin)
    // affectedUserID = the user account that was changed
    // employeeID = the employee whose account was changed (e.g., John)
    await logUserAction(
      actorUserID, 
      newStatus === 'Active' ? 'ACTIVATE_USER' : 'DEACTIVATE_USER', 
      { 
        affectedUserID: parseInt(userID),
        employeeID: user.employeeInternalID 
      }
    );

    res.json({
      success: true,
      message: `Account ${newStatus === 'Active' ? 'activated' : 'deactivated'}`,
      userStatus: newStatus,
    });
  } catch (error) {
    console.error('Toggle status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Upload / update profile photo - stores file in /storage/profilePictures
// ---------------------------------------------------------------------------
app.put('/users/:userID/photo', profilePictureUpload.single('photo'), async (req, res) => {
  try {
    const { userID } = req.params;

    const connection = await pool.getConnection();
    const [users] = await connection.query('SELECT id, photo FROM users WHERE id = ?', [userID]);
    if (users.length === 0) {
      connection.release();
      // Delete uploaded file if user not found
      if (req.file) {
        fs.unlink(req.file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      }
      return res.status(404).json({ error: 'User not found' });
    }

    const existingPhoto = users[0].photo;

    if (!req.file) {
      connection.release();
      return res.status(400).json({ error: 'No photo file provided' });
    }

    // Create file path relative to storage
    const photoPath = `/storage/profilePictures/${req.file.filename}`;

    // Update user record with photo path
    await connection.query('UPDATE users SET photo = ? WHERE id = ?', [photoPath, userID]);
    connection.release();

    // Log the action
    const actorUserID = req.headers['x-user-id'] || userID;
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    await logUserAction(actorUserID, 'UPDATE_PROFILE_PHOTO', {}, `Updated profile photo for user #${userID}`);

    // Delete old photo file if it exists and is a file path (not old BLOB data)
    if (existingPhoto && typeof existingPhoto === 'string' && existingPhoto.startsWith('/storage/profilePictures/')) {
      const oldFilePath = path.join(__dirname, '..', existingPhoto);
      fs.unlink(oldFilePath, (err) => {
        if (err) console.error('Error deleting old photo file:', err);
      });
    }

    res.json({ success: true, message: 'Photo updated', photo: photoPath });
  } catch (error) {
    console.error('Update photo error:', error);
    // Delete uploaded file if error occurs
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Create new employee
// ---------------------------------------------------------------------------
app.post('/employees', async (req, res) => {
  try {
    const { employeeID, firstName, lastName, position, contactNumber, employeeStatus, departmentID } = req.body;
    const actorRole = req.headers['x-user-role'];
    const actorDepartmentID = req.headers['x-department-id'];

    if (!employeeID || !firstName || !lastName || !position) {
      return res.status(400).json({
        error: 'Employee ID, first name, last name, and position are required',
      });
    }

    if (contactNumber && !validateContactNumber(contactNumber)) {
      return res.status(400).json({
        error: 'Invalid contact number. Must be 10 digits (e.g., 9171234567)',
      });
    }

    // Determine which department to use
    let targetDepartmentID = departmentID || actorDepartmentID || 1;

    const connection = await pool.getConnection();

    const normalizedEmployeeID = employeeID.trim();
    const normalizedFirstName  = firstName.trim().toLowerCase();
    const normalizedLastName   = lastName.trim().toLowerCase();

    const [sameID] = await connection.query(
      `SELECT employeeID FROM employeemanagement
       WHERE employeeID = ? AND employeeStatus = 'Active'`,
      [normalizedEmployeeID]
    );
    if (sameID.length > 0) {
      connection.release();
      return res.status(400).json({ error: 'Employee ID already exists' });
    }

    const [sameName] = await connection.query(
      `SELECT employeeID FROM employeemanagement
       WHERE LOWER(firstName) = ? AND LOWER(lastName) = ? AND employeeStatus = 'Active'`,
      [normalizedFirstName, normalizedLastName]
    );
    if (sameName.length > 0) {
      connection.release();
      return res.status(400).json({
        error: 'An active employee with the same First Name and Last Name already exists',
      });
    }

    const formattedContact = contactNumber ? formatContactNumber(contactNumber) : '';

    // Check for duplicate contact number (only for active employees)
    if (formattedContact) {
      const [sameContact] = await connection.query(
        `SELECT employeeID FROM employeemanagement
         WHERE contactNumber = ? AND employeeStatus = 'Active'`,
        [formattedContact]
      );
      if (sameContact.length > 0) {
        connection.release();
        return res.status(400).json({
          error: 'Contact number already exists. Each employee must have a unique contact number.',
        });
      }
    }

    await connection.query(
      `INSERT INTO employeemanagement
       (employeeID, departmentID, firstName, lastName, position, contactNumber, employeeStatus, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [normalizedEmployeeID, targetDepartmentID, firstName.trim(), lastName.trim(), position, formattedContact, employeeStatus || 'Active']
    );

    const [newEmployee] = await connection.query(
      'SELECT * FROM employeemanagement WHERE employeeID = ?',
      [normalizedEmployeeID]
    );
    connection.release();

    const employeeInternalID = newEmployee[0]?.id;
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id'];
    await logUserAction(actorUserID, 'ADD_EMPLOYEE', { 
      employeeID: employeeInternalID,
      employeeDepartmentID: targetDepartmentID 
    });

    res.status(201).json({ success: true, employee: newEmployee[0] });
  } catch (err) {
    console.error('Create employee error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get all employees
// ---------------------------------------------------------------------------
app.get('/employees', async (req, res) => {
  try {
    const { search, departmentID } = req.query;
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    const isAdminPage = req.headers['x-admin-page'] === 'true'; // Flag to indicate admin page
    
    console.log('GET /employees - Query params:', { search, departmentID });
    console.log('GET /employees - Headers:', { userRole, userDepartmentID, isAdminPage });
    
    const connection = await pool.getConnection();

    let query = 'SELECT id, employeeID, firstName, lastName, position, contactNumber, employeeStatus, departmentID FROM employeemanagement';
    const params = [];
    const conditions = [];

    // Department filtering logic:
    // 1. If departmentID query param provided AND user is superadmin -> use it
    // 2. If departmentID query param provided AND user is NOT superadmin -> enforce user's department
    // 3. If no departmentID but user is NOT superadmin -> enforce user's department
    // 4. If superadmin with no departmentID -> show all
    
    let effectiveDepartmentID = departmentID;
    
    if (userRole !== 'superadmin' && userDepartmentID) {
      // Non-superadmin users can only see their own department
      effectiveDepartmentID = userDepartmentID;
      console.log('Non-superadmin user - enforcing departmentID:', effectiveDepartmentID);
    }
    
    if (effectiveDepartmentID) {
      console.log('Adding departmentID filter:', effectiveDepartmentID);
      conditions.push('departmentID = ?');
      params.push(effectiveDepartmentID);
    } else {
      console.log('No department filter applied - showing all (superadmin)');
    }

    if (search) {
      const terms = search.trim().split(/\s+/).filter(Boolean);
      if (terms.length > 0) {
        const searchConditions = terms.map(() =>
          '(employeeID LIKE ? OR firstName LIKE ? OR lastName LIKE ? OR position LIKE ? OR employeeStatus LIKE ?)'
        ).join(' AND ');
        conditions.push(`(${searchConditions})`);
        terms.forEach((term) => {
          const p = `%${term}%`;
          params.push(p, p, p, p, p);
        });
      }
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    console.log('Final query:', query);
    console.log('Query params:', params);

    const [employees] = await connection.query(query, params);
    connection.release();

    console.log('Found employees:', employees.length);
    res.json(employees);
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get single employee by ID
// ---------------------------------------------------------------------------
app.get('/employees/:employeeID', async (req, res) => {
  try {
    const { employeeID } = req.params;
    const connection = await pool.getConnection();
    
    const [employees] = await connection.query(
      'SELECT employeeID, firstName, lastName, position, contactNumber, employeeStatus FROM employeemanagement WHERE employeeID = ?',
      [employeeID]
    );
    connection.release();

    if (employees.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(employees[0]);
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Get unique positions
// ---------------------------------------------------------------------------
app.get('/employees/positions/list', async (req, res) => {
  try {
    const { departmentID } = req.query;
    console.log('GET /employees/positions/list - departmentID:', departmentID);
    
    const connection = await pool.getConnection();
    
    let query = 'SELECT DISTINCT position FROM employeemanagement WHERE position IS NOT NULL AND position != ""';
    let params = [];
    
    // Filter by department if provided
    if (departmentID) {
      query += ' AND departmentID = ?';
      params.push(departmentID);
    }
    
    query += ' ORDER BY position';
    
    console.log('Query:', query, 'Params:', params);
    
    const [positions] = await connection.query(query, params);
    connection.release();

    console.log('Found positions:', positions.map((p) => p.position));
    res.json(positions.map((p) => p.position));
  } catch (error) {
    console.error('Get positions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Update employee
// ---------------------------------------------------------------------------
app.put('/employees/:employeeID', async (req, res) => {
  try {
    const oldEmployeeID = req.params.employeeID;
    const { employeeID: newEmployeeID, firstName, lastName, position, contactNumber, employeeStatus, departmentID } = req.body;

    if (contactNumber && !validateContactNumber(contactNumber)) {
      return res.status(400).json({ error: 'Invalid contact number. Must be 10 digits (e.g., 9171234567)' });
    }

    const connection = await pool.getConnection();

    const resolvedNewID = (newEmployeeID && newEmployeeID.trim()) ? newEmployeeID.trim() : oldEmployeeID;

    if (resolvedNewID !== oldEmployeeID) {
      const [existingWithNewID] = await connection.query(
        "SELECT employeeID FROM employeemanagement WHERE employeeID = ? AND employeeStatus = 'Active'",
        [resolvedNewID]
      );
      if (existingWithNewID.length > 0) {
        connection.release();
        return res.status(400).json({ error: 'Employee ID already exists' });
      }
    }

    const [existing] = await connection.query(
      'SELECT employeeID, firstName, lastName, position, contactNumber, employeeStatus, departmentID FROM employeemanagement WHERE employeeID = ?',
      [oldEmployeeID]
    );
    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Employee not found' });
    }

    const employee = existing[0];
    const formattedContact = contactNumber ? formatContactNumber(contactNumber) : '';
    const newEmployeeStatus = employeeStatus || 'Active';
    const targetDepartmentID = departmentID || employee.departmentID || 1;

    // Check if department is active before allowing employee activation
    if (newEmployeeStatus === 'Active') {
      const [deptCheck] = await connection.query(
        'SELECT isActive, departmentName FROM departments WHERE id = ?',
        [targetDepartmentID]
      );
      
      if (deptCheck.length > 0 && deptCheck[0].isActive === 0) {
        connection.release();
        return res.status(403).json({ 
          error: `Cannot activate employee. The department "${deptCheck[0].departmentName}" is currently deactivated. Please activate the department first.` 
        });
      }
    }

    // Check for duplicate contact number when updating (only for active employees)
    if (formattedContact) {
      const [sameContact] = await connection.query(
        `SELECT employeeID FROM employeemanagement
         WHERE contactNumber = ? AND employeeStatus = 'Active' AND employeeID != ?`,
        [formattedContact, oldEmployeeID]
      );
      if (sameContact.length > 0) {
        connection.release();
        return res.status(400).json({
          error: 'Contact number already exists. Each employee must have a unique contact number.',
        });
      }
    }

    // Check if this employee is linked to the System Admin user
    const [linkedUsers] = await connection.query(
      'SELECT u.id as userID, u.username, u.name, u.accessRole FROM users u JOIN employeemanagement e ON u.employeeInternalID = e.id WHERE e.employeeID = ?',
      [oldEmployeeID]
    );

    // Prevent deactivation of System Admin's employee record
    const isSystemAdminEmployee = linkedUsers.some(user => 
      user.name === 'System Admin' || 
      user.username === 'admin' || 
      (user.accessRole === 'admin' && oldEmployeeID === '00-0000-0000')
    );

    if (newEmployeeStatus === 'Inactive' && isSystemAdminEmployee) {
      connection.release();
      return res.status(403).json({ 
        error: 'Cannot deactivate the System Admin employee record. This account is protected.' 
      });
    }

    await connection.query(
      'UPDATE employeemanagement SET employeeID = ?, departmentID = ?, firstName = ?, lastName = ?, position = ?, contactNumber = ?, employeeStatus = ? WHERE employeeID = ?',
      [resolvedNewID, targetDepartmentID, firstName, lastName, position, formattedContact, newEmployeeStatus, oldEmployeeID]
    );

    const newUserStatus = (newEmployeeStatus === 'Active' || newEmployeeStatus === 'Activated') ? 'Active' : 'Inactive';
    
    // Update user status for linked accounts
    if (linkedUsers.length > 0) {
      await connection.query(
        'UPDATE users u JOIN employeemanagement e ON u.employeeInternalID = e.id SET u.userStatus = ? WHERE e.employeeID = ?',
        [newUserStatus, String(resolvedNewID).trim()]
      );
    }

    const [updatedEmployees] = await connection.query(
      'SELECT id, employeeID, departmentID, firstName, lastName, position, contactNumber, employeeStatus FROM employeemanagement WHERE employeeID = ?',
      [resolvedNewID]
    );
    connection.release();

    const employeeInternalID = updatedEmployees[0]?.id;
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    const actorUserID = req.headers['x-user-id'];
    
    // Determine the action based on status change
    let action = 'EDIT_EMPLOYEE';
    if (employee.employeeStatus !== newEmployeeStatus) {
      action = newEmployeeStatus === 'Active' ? 'ACTIVATE_EMPLOYEE' : 'DEACTIVATE_EMPLOYEE';
    }
    
    await logUserAction(actorUserID, action, { 
      employeeID: employeeInternalID,
      employeeDepartmentID: targetDepartmentID 
    });

    if (updatedEmployees.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json({ success: true, employee: updatedEmployees[0] });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Logout endpoint
// ---------------------------------------------------------------------------
app.post('/logout', async (req, res) => {
  try {
    const { userID } = req.body;
    console.log('Logout request received for userID:', userID);
    
    if (!userID) {
      console.error('Logout failed: No userID provided');
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Get user info for better logging
    const connection = await pool.getConnection();
    const [users] = await connection.query('SELECT username FROM users WHERE id = ?', [userID]);
    connection.release();
    
    const username = users.length > 0 ? users[0].username : 'Unknown';
    console.log('Logging out user:', username, 'with userID:', userID);
    
    await logUserAction(userID, 'LOGOUT', {});
    console.log('Logout logged successfully for:', username);
    
    res.json({ success: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------------------------------------------------------------------------
// Department Management Endpoints (Super Admin Only)
// ---------------------------------------------------------------------------

// Get all departments
app.get('/departments', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [departments] = await connection.query(
      'SELECT * FROM departments ORDER BY departmentName ASC'
    );
    connection.release();
    res.json(departments);
  } catch (err) {
    console.error('Get departments error:', err);
    res.status(500).json({ error: 'Failed to fetch departments' });
  }
});

// Get single department
app.get('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [departments] = await connection.query(
      'SELECT * FROM departments WHERE id = ?',
      [id]
    );
    connection.release();
    
    if (departments.length === 0) {
      return res.status(404).json({ error: 'Department not found' });
    }
    
    res.json(departments[0]);
  } catch (err) {
    console.error('Get department error:', err);
    res.status(500).json({ error: 'Failed to fetch department' });
  }
});

// Create new department
app.post('/departments', async (req, res) => {
  try {
    const { departmentCode, departmentName, description } = req.body;
    const actorUserID = req.headers['x-user-id'] || '';

    if (!departmentCode || !departmentName) {
      return res.status(400).json({ error: 'Missing required fields: departmentCode, departmentName' });
    }

    const connection = await pool.getConnection();

    // Check if department code already exists
    const [existing] = await connection.query(
      'SELECT id FROM departments WHERE departmentCode = ?',
      [departmentCode]
    );

    if (existing.length > 0) {
      connection.release();
      return res.status(400).json({ error: 'Department code already exists' });
    }

    const [result] = await connection.query(
      'INSERT INTO departments (departmentCode, departmentName, description, isActive) VALUES (?, ?, ?, 1)',
      [departmentCode, departmentName, description || null]
    );

    connection.release();

    // Log the action
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    await logUserAction(actorUserID, 'CREATE_DEPARTMENT', {}, `Created department "${departmentName}" (${departmentCode})`);

    res.status(201).json({
      success: true,
      departmentID: result.insertId,
      message: 'Department created successfully'
    });
  } catch (err) {
    console.error('Create department error:', err);
    res.status(500).json({ error: 'Failed to create department' });
  }
});

// Update department
app.put('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { departmentCode, departmentName, description, isActive } = req.body;
    const actorUserID = req.headers['x-user-id'] || '';

    if (!departmentCode || !departmentName) {
      return res.status(400).json({ error: 'Missing required fields: departmentCode, departmentName' });
    }

    const connection = await pool.getConnection();

    try {
      // Check if department exists
      const [existing] = await connection.query(
        'SELECT * FROM departments WHERE id = ?',
        [id]
      );

      if (existing.length === 0) {
        connection.release();
        return res.status(404).json({ error: 'Department not found' });
      }

      const oldIsActive = existing[0].isActive;
      
      // Prevent users from deactivating their own department
      if (isActive === 0 && oldIsActive === 1) {
        // Get the actor's department
        const actorDepartmentID = req.headers['x-department-id'];
        
        if (actorDepartmentID && parseInt(actorDepartmentID) === parseInt(id)) {
          connection.release();
          return res.status(403).json({ 
            error: `You cannot deactivate your own department "${departmentName}". Only other departments can be deactivated.` 
          });
        }
      }

      // Check if new department code conflicts with another department
      const [codeConflict] = await connection.query(
        'SELECT id FROM departments WHERE departmentCode = ? AND id != ?',
        [departmentCode, id]
      );

      if (codeConflict.length > 0) {
        connection.release();
        return res.status(400).json({ error: 'Department code already exists' });
      }

      // Update department
      await connection.query(
        'UPDATE departments SET departmentCode = ?, departmentName = ?, description = ?, isActive = ? WHERE id = ?',
        [departmentCode, departmentName, description || null, isActive !== undefined ? isActive : 1, id]
      );

      // If department status changed, cascade to employees and their user accounts
      if (oldIsActive !== isActive) {
        const newEmployeeStatus = isActive === 1 ? 'Active' : 'Inactive';
        const newUserStatus = isActive === 1 ? 'Active' : 'Inactive';

        // Update all employees in this department
        await connection.query(
          'UPDATE employeemanagement SET employeeStatus = ? WHERE departmentID = ?',
          [newEmployeeStatus, id]
        );

        // Update all user accounts linked to employees in this department
        await connection.query(
          `UPDATE users u 
           JOIN employeemanagement e ON u.employeeInternalID = e.id 
           SET u.userStatus = ? 
           WHERE e.departmentID = ?`,
          [newUserStatus, id]
        );

        console.log(`[Department ${id}] Cascaded status change to employees and users: ${newEmployeeStatus}`);
      }

      connection.release();

      // Log the action
      const ip = req.ip || req.headers['x-forwarded-for'] || '';
      const statusChangeMsg = oldIsActive !== isActive 
        ? ` and ${isActive === 1 ? 'activated' : 'deactivated'} all employees` 
        : '';
      await logUserAction(actorUserID, 'UPDATE_DEPARTMENT', {}, `Updated department "${departmentName}" (${departmentCode})${statusChangeMsg}`);

      res.json({
        success: true,
        message: oldIsActive !== isActive 
          ? `Department ${isActive === 1 ? 'activated' : 'deactivated'} successfully. All employees in this department have been ${isActive === 1 ? 'activated' : 'deactivated'}.`
          : 'Department updated successfully'
      });
    } catch (dbError) {
      connection.release();
      throw dbError;
    }
  } catch (err) {
    console.error('Update department error:', err);
    res.status(500).json({ error: 'Failed to update department' });
  }
});

// Delete department
app.delete('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const actorUserID = req.headers['x-user-id'] || '';

    // Prevent deletion of EDPS department (id = 1)
    if (id === '1') {
      return res.status(400).json({ error: 'Cannot delete the default EDPS department' });
    }

    const connection = await pool.getConnection();

    // Check if department exists
    const [existing] = await connection.query(
      'SELECT * FROM departments WHERE id = ?',
      [id]
    );

    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Department not found' });
    }

    // Check if department has any users
    const [users] = await connection.query(
      'SELECT COUNT(*) as count FROM users WHERE departmentID = ?',
      [id]
    );

    if (users[0].count > 0) {
      connection.release();
      return res.status(400).json({ 
        error: `Cannot delete department. It has ${users[0].count} user(s) assigned to it.` 
      });
    }

    // Check if department has any data (documents, properties, etc.)
    const [documents] = await connection.query(
      'SELECT COUNT(*) as count FROM documents WHERE departmentID = ?',
      [id]
    );

    const [properties] = await connection.query(
      'SELECT COUNT(*) as count FROM properties WHERE departmentID = ?',
      [id]
    );

    const [supplies] = await connection.query(
      'SELECT COUNT(*) as count FROM supplies WHERE departmentID = ?',
      [id]
    );

    const totalRecords = documents[0].count + properties[0].count + supplies[0].count;

    if (totalRecords > 0) {
      connection.release();
      return res.status(400).json({ 
        error: `Cannot delete department. It has ${totalRecords} record(s) (documents, properties, or supplies) associated with it.` 
      });
    }

    const departmentName = existing[0].departmentName;
    const departmentCode = existing[0].departmentCode;

    await connection.query('DELETE FROM departments WHERE id = ?', [id]);

    connection.release();

    // Log the action
    const ip = req.ip || req.headers['x-forwarded-for'] || '';
    await logUserAction(actorUserID, 'DELETE_DEPARTMENT', {}, `Deleted department "${departmentName}" (${departmentCode})`);

    res.json({
      success: true,
      message: 'Department deleted successfully'
    });
  } catch (err) {
    console.error('Delete department error:', err);
    res.status(500).json({ error: 'Failed to delete department' });
  }
});

// ---------------------------------------------------------------------------
// Get logs
// ---------------------------------------------------------------------------
app.get('/logs', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    const connection = await pool.getConnection();
    
    // Build query with department filtering
    // Superadmin sees all departments, others see only their department
    let query = `SELECT 
              l.id as logID, 
              l.id as activityLogID, 
              l.userInternalID, 
              l.affectedUserID,
              l.action,
              l.dateAndTime as timestamp,
              l.documentID, 
              l.propertyID, 
              l.employeeID,
              l.employeeDepartmentID,
              l.supplyID,
              l.icsID,
              COALESCE(u.username, 'Unknown User') as username, 
              u.name, 
              u.departmentID,
              dept.departmentName,
              empDept.departmentName as employeeDepartmentName,
              affectedUser.username as affectedUsername,
              affectedUser.departmentID as affectedUserDepartmentID,
              affectedUserDept.departmentName as affectedUserDepartmentName,
              d.docID as docCode,
              d.docType,
              d.subjects as docSubject,
              p.propertyID as propCode,
              p.propertyName,
              p.parNo,
              i.icsID as icsCode,
              i.propertyName as icsName,
              i.descriptions as icsDescription,
              CONCAT(emp.firstName, ' ', emp.lastName) as transferredToName,
              emp.employeeID as transferredToEmployeeID,
              CONCAT(editedEmp.firstName, ' ', editedEmp.lastName) as editedEmployeeName,
              editedEmp.employeeID as editedEmployeeID,
              s.id as supplyInternalID,
              s.supplyDescription,
              s.category as supplyCategory
       FROM activitylog l
       LEFT JOIN users u ON l.userInternalID = u.id
       LEFT JOIN departments dept ON u.departmentID = dept.id
       LEFT JOIN departments empDept ON l.employeeDepartmentID = empDept.id
       LEFT JOIN users affectedUser ON l.affectedUserID = affectedUser.id
       LEFT JOIN departments affectedUserDept ON affectedUser.departmentID = affectedUserDept.id
       LEFT JOIN documents d ON d.id = (
         SELECT d2.id FROM documents d2
         WHERE d2.docID NOT LIKE '%-v%'
           AND d2.docID = (SELECT d3.docID FROM documents d3 WHERE d3.id = l.documentID LIMIT 1)
         ORDER BY d2.versionNumber DESC LIMIT 1
       )
       LEFT JOIN properties p ON p.id = (
         SELECT p2.id FROM properties p2
         WHERE p2.propertyID LIKE CONCAT(
           SUBSTRING_INDEX(
             (SELECT p3.propertyID FROM properties p3 WHERE p3.id = l.propertyID LIMIT 1),
             '.', 1
           ), '%'
         )
         ORDER BY p2.versionNumber DESC LIMIT 1
       )
       LEFT JOIN ics i ON l.icsID = i.id
       LEFT JOIN employeemanagement emp ON l.employeeID = emp.id
       LEFT JOIN employeemanagement editedEmp ON l.employeeID = editedEmp.id
       LEFT JOIN supplies s ON l.supplyID = s.id`;
    
    const queryParams = [];
    
    // Add department filter - all roles see only their own department's logs
    if (userDepartmentID) {
      query += ' WHERE l.departmentID = ?';
      queryParams.push(userDepartmentID);
    }
    
    query += ' ORDER BY l.dateAndTime DESC';
    
    const [rows] = await connection.query(query, queryParams);
    connection.release();
    
    console.log(`GET /logs - Returned ${rows.length} log entries for role: ${userRole}, department: ${userDepartmentID || 'none'}`);
    res.json(rows);
  } catch (err) {
    console.error('Get logs error:', err);
    console.error('Error details:', err.message);
    console.error('Error stack:', err.stack);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// ---------------------------------------------------------------------------
// WebSocket connection handler
// ---------------------------------------------------------------------------
wss.on('connection', (ws) => {
  console.log('New WebSocket connection for logs');
  logSubscribers.add(ws);

  ws.on('close', () => {
    console.log('WebSocket connection closed');
    logSubscribers.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    logSubscribers.delete(ws);
  });
});

// Helper function to broadcast new log
const broadcastNewLog = (log) => {
  const transformedLog = {
    logID: log.id || log.logID,
    activityID: log.id || log.logID,
    date: new Date(log.dateAndTime).toISOString().split('T')[0],
    time: new Date(log.dateAndTime).toTimeString().split(' ')[0],
    username: log.username || 'Unknown',
    action: formatActionForBroadcast(log.action),
    departmentID: log.departmentID || null,
    documentID: log.documentID || null,
    propertyID: log.propertyID || null,
    employeeID: log.employeeID || null,
    supplyID: log.supplyID || null,
    icsID: log.icsID || null,
  };

  logSubscribers.forEach((subscriber) => {
    if (subscriber.readyState === 1) {
      subscriber.send(JSON.stringify({
        type: 'NEW_LOG',
        data: transformedLog,
      }));
    }
  });
};

const formatActionForBroadcast = (action) => {
  if (!action) return 'Unknown Action';
  const map = {
    LOGIN: 'User Login',
    LOGOUT: 'User Logout',
    CREATE_USER: 'User Created',
    UPDATE_USER: 'User Updated',
    RESET_PASSWORD: 'Password Reset',
    SET_PASSWORD: 'Password Set',
    TOGGLE_USER_STATUS: 'Account Status Updated',
    UPDATE_PROFILE_PHOTO: 'Profile Photo Updated',
    CREATE_EMPLOYEE: 'Employee Created',
    UPDATE_EMPLOYEE: 'Employee Updated',
    CREATE_PROPERTY: 'Property Created',
    UPDATE_PROPERTY: 'Property Updated',
    DELETE_PROPERTY: 'Property Deleted',
    TRANSFER_PROPERTY: 'Property Transferred',
    CONDEMN_PROPERTY: 'Property Condemned',
    CREATE_DOCUMENT: 'Document Created',
    UPDATE_DOCUMENT: 'Document Updated',
    DELETE_DOCUMENT: 'Document Deleted',
    ARCHIVE_DOCUMENT: 'Document Archived',
    CREATE_SUPPLY: 'Supply Created',
    UPDATE_SUPPLY: 'Supply Updated',
    DELETE_SUPPLY: 'Supply Deleted',
    ISSUE_SUPPLY: 'Supply Issued',
    CREATE_DEPARTMENT: 'Department Created',
    UPDATE_DEPARTMENT: 'Department Updated',
    DELETE_DEPARTMENT: 'Department Deleted',
  };
  if (map[action]) return map[action];
  return action
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

// ---------------------------------------------------------------------------
// Get all supplies
// ---------------------------------------------------------------------------
app.get('/supplies', async (req, res) => {
  try {
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    const connection = await pool.getConnection();
    
    let query = 'SELECT id, id as supplyID, departmentID, supplyDescription, category, unit, quantity, createdAt, updatedAt FROM supplies';
    let params = [];
    
    // All users (including superadmin) see only their department's supplies
    if (userDepartmentID) {
      query += ' WHERE departmentID = ?';
      params.push(userDepartmentID);
    }
    
    query += ' ORDER BY category, supplyDescription';
    
    const [supplies] = await connection.query(query, params);
    connection.release();
    res.json(supplies);
  } catch (err) {
    console.error('Error fetching supplies:', err);
    res.status(500).json({ error: 'Failed to fetch supplies' });
  }
});

// ---------------------------------------------------------------------------
// Add new supply
// ---------------------------------------------------------------------------
app.post('/supplies', async (req, res) => {
  let connection;
  try {
    const { supplyDescription, category, unit, quantity } = req.body;
    const actorUserID = req.headers['x-user-id'] || null;
    const userDepartmentID = req.headers['x-department-id'] || '1';

    if (!supplyDescription || !category || !unit || quantity === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    connection = await pool.getConnection();

    // Check if supply with same description already exists (case-insensitive) in the same department
    const [existingSupply] = await connection.query(
      `SELECT id, quantity FROM supplies 
       WHERE LOWER(TRIM(supplyDescription)) = LOWER(TRIM(?)) 
       AND LOWER(TRIM(category)) = LOWER(TRIM(?))
       AND departmentID = ?`,
      [supplyDescription, category, userDepartmentID]
    );

    let supplyID;
    let isNewSupply = false;

    if (existingSupply.length > 0) {
      // Supply exists - merge quantities
      const existingQty = existingSupply[0].quantity || 0;
      const newTotalQty = existingQty + parseInt(quantity);
      
      await connection.query(
        `UPDATE supplies SET quantity = ? WHERE id = ?`,
        [newTotalQty, existingSupply[0].id]
      );
      
      supplyID = existingSupply[0].id;
      console.log(`Merged supply: ID ${supplyID}, old qty ${existingQty}, added ${quantity}, new qty ${newTotalQty}`);
    } else {
      // New supply - insert as usual
      const [result] = await connection.query(
        `INSERT INTO supplies (departmentID, supplyDescription, category, unit, quantity) 
         VALUES (?, ?, ?, ?, ?)`,
        [userDepartmentID, supplyDescription.trim(), category.trim(), unit.trim(), parseInt(quantity)]
      );

      supplyID = result.insertId;
      isNewSupply = true;
    }

    // Log the action (non-critical — don't let logging failure block the response)
    try {
      const mergeNote = !isNewSupply ? ' merged with existing supply' : '';
      await logUserAction(
        actorUserID,
        isNewSupply ? 'CREATE_SUPPLY' : 'UPDATE_SUPPLY',
        { supplyID: supplyID },
        isNewSupply ? `Added supply "${supplyDescription.trim()}" (${category.trim()})` : `Merged ${quantity} units into supply "${supplyDescription.trim()}"`
      );
    } catch (logErr) {
      console.error('Supply log error (non-critical):', logErr.message);
    }

    connection.release();

    console.log('About to send 201 response, supplyID:', supplyID);
    return res.status(201).json({ 
      message: isNewSupply ? 'Supply added successfully' : 'Quantity merged with existing supply',
      supplyID,
      merged: !isNewSupply
    });
  } catch (err) {
    console.error('Error adding supply:', err);
    if (connection) {
      connection.release();
    }
    return res.status(500).json({ error: 'Failed to add supply' });
  }
});

// ---------------------------------------------------------------------------
// Update supply
// ---------------------------------------------------------------------------
app.put('/supplies/:supplyID', async (req, res) => {
  let connection;
  let connectionReleased = false;
  
  try {
    const { supplyID } = req.params;
    const { supplyDescription, unit, quantity } = req.body;
    const actorUserID = req.headers['x-user-id'] || null;

    console.log('PUT /supplies/:supplyID - Request received:', {
      supplyID,
      supplyDescription,
      unit,
      quantity,
      actorUserID
    });

    if (!supplyDescription || !unit || quantity === undefined) {
      console.log('PUT /supplies/:supplyID - Missing required fields');
      return res.status(400).json({ error: 'Missing required fields' });
    }

    connection = await pool.getConnection();

    // Get old values for logging
    const [oldSupply] = await connection.query(
      'SELECT * FROM supplies WHERE id = ?',
      [supplyID]
    );

    if (oldSupply.length === 0) {
      console.log('PUT /supplies/:supplyID - Supply not found:', supplyID);
      connection.release();
      connectionReleased = true;
      return res.status(404).json({ error: 'Supply not found' });
    }

    const parsedQuantity = parseInt(quantity);
    const oldQuantity = parseInt(oldSupply[0].quantity);
    console.log('PUT /supplies/:supplyID - Parsed quantity:', parsedQuantity, 'Old quantity:', oldQuantity);

    // If quantity is being changed to 0 or less (and wasn't already 0), delete the supply
    if (parsedQuantity <= 0 && oldQuantity > 0) {
      console.log('PUT /supplies/:supplyID - Deleting supply (quantity changed to 0)');
      
      await connection.query(
        'DELETE FROM supplies WHERE id = ?',
        [supplyID]
      );

      // Log the deletion
      try {
        await logUserAction(actorUserID, 'DELETE_SUPPLY', { supplyID: parseInt(supplyID) }, `Deleted supply "${supplyDescription}" (quantity reached 0)`);
      } catch (logError) {
        console.error('PUT /supplies/:supplyID - Activity log error (non-critical):', logError.message);
      }

      connection.release();
      connectionReleased = true;
      console.log('PUT /supplies/:supplyID - Supply deleted successfully');

      return res.json({ 
        message: 'Supply deleted (quantity reached 0)',
        deleted: true
      });
    } else {
      console.log('PUT /supplies/:supplyID - Updating supply');
      
      // Update supply (even if quantity is 0, as long as it was already 0)
      await connection.query(
        `UPDATE supplies 
         SET supplyDescription = ?, unit = ?, quantity = ?
         WHERE id = ?`,
        [supplyDescription, unit, parsedQuantity, supplyID]
      );

      connection.release();
      connectionReleased = true;

      // Log the action (non-critical)
      try {
        await logUserAction(actorUserID, 'UPDATE_SUPPLY', { supplyID: parseInt(supplyID) }, `Updated supply "${supplyDescription}" — qty: ${parsedQuantity} ${unit}`);
      } catch (logErr) {
        console.error('Supply log error (non-critical):', logErr.message);
      }

      console.log('PUT /supplies/:supplyID - Supply updated successfully');

      return res.json({ message: 'Supply updated successfully' });
    }
  } catch (err) {
    console.error('PUT /supplies/:supplyID - Error:', err);
    if (connection && !connectionReleased) {
      try {
        connection.release();
      } catch (releaseError) {
        console.error('PUT /supplies/:supplyID - Connection release error:', releaseError.message);
      }
    }
    return res.status(500).json({ error: 'Failed to update supply' });
  }
});

// ---------------------------------------------------------------------------
// Supply Issuance Endpoints
// ---------------------------------------------------------------------------

// Get all supply issuances with details
app.get('/supply-issuance', async (req, res) => {
  let connection;
  try {
    console.log('GET /supply-issuance - Request received');
    const userRole = req.headers['x-user-role'];
    const userDepartmentID = req.headers['x-department-id'];
    
    connection = await pool.getConnection();
    
    let query = `
      SELECT 
        si.id as issuanceID,
        si.employeeInternalID,
        CONCAT(e.firstName, ' ', e.lastName) as employeeName,
        si.supplyDescription,
        si.category,
        si.quantity,
        si.unit,
        si.issuanceDate,
        si.departmentID,
        si.pdfPath
      FROM supply_issuance si
      LEFT JOIN employeemanagement e ON si.employeeInternalID = e.id`;
    
    let params = [];
    
    // Superadmin sees all departments, others see only their department
    if (userRole !== 'superadmin' && userDepartmentID) {
      query += ' WHERE si.departmentID = ?';
      params.push(userDepartmentID);
    }
    
    query += ' ORDER BY si.issuanceDate DESC';
    
    const [issuances] = await connection.query(query, params);

    console.log('GET /supply-issuance - Found', issuances.length, 'records');
    
    connection.release();
    res.json(issuances);
  } catch (err) {
    console.error('GET /supply-issuance - Error:', err);
    if (connection) connection.release();
    res.status(500).json({ error: 'Failed to fetch supply issuances' });
  }
});

// Create new supply issuance
app.post('/supply-issuance', async (req, res) => {
  let connection;
  try {
    const { employeeID, supplyItems } = req.body;
    const actorUserID = req.headers['x-user-id'] || null;

    console.log('POST /supply-issuance - Request received:', {
      employeeID,
      supplyItemsCount: supplyItems?.length,
      actorUserID
    });

    if (!employeeID || !supplyItems || supplyItems.length === 0) {
      console.log('POST /supply-issuance - Missing required fields');
      return res.status(400).json({ error: 'Missing required fields' });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Convert employee name/ID to internal ID
    let employeeInternalID = null;
    const [employees] = await connection.query(
      `SELECT id FROM employeemanagement 
       WHERE CONCAT(firstName, ' ', lastName) = ? OR employeeID = ?
       LIMIT 1`,
      [employeeID, employeeID]
    );

    if (employees.length === 0) {
      console.log('POST /supply-issuance - Employee not found:', employeeID);
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    employeeInternalID = employees[0].id;

    // Process each supply item
    for (const item of supplyItems) {
      const { supplyID, quantity } = item;

      console.log('POST /supply-issuance - Processing item:', { supplyID, quantity });

      if (!supplyID || !quantity || quantity <= 0) {
        console.log('POST /supply-issuance - Invalid supply item data');
        await connection.rollback();
        connection.release();
        return res.status(400).json({ error: 'Invalid supply item data' });
      }

      // Check current supply quantity
      const [supply] = await connection.query(
        'SELECT id, quantity, supplyDescription, unit, category FROM supplies WHERE id = ?',
        [supplyID]
      );

      if (supply.length === 0) {
        console.log('POST /supply-issuance - Supply not found:', supplyID);
        await connection.rollback();
        connection.release();
        return res.status(404).json({ error: `Supply ID ${supplyID} not found` });
      }

      console.log('POST /supply-issuance - Supply found:', {
        supplyID,
        description: supply[0].supplyDescription,
        available: supply[0].quantity,
        requested: quantity
      });

      if (supply[0].quantity < quantity) {
        console.log('POST /supply-issuance - Insufficient quantity');
        await connection.rollback();
        connection.release();
        return res.status(400).json({ 
          error: `Insufficient quantity for supply "${supply[0].supplyDescription}". Available: ${supply[0].quantity}, Requested: ${quantity}` 
        });
      }

      // Insert issuance record
      console.log('POST /supply-issuance - Inserting issuance record');
      await connection.query(
        `INSERT INTO supply_issuance 
         (employeeInternalID, supplyInternalID, departmentID, supplyDescription, category, quantity, unit, issuedByUserInternalID) 
         VALUES (?, ?, 1, ?, ?, ?, ?, ?)`,
        [employeeInternalID, supply[0].id, supply[0].supplyDescription, supply[0].category, quantity, supply[0].unit, actorUserID]
      );

      // Deduct quantity from supplies
      const newQuantity = supply[0].quantity - quantity;
      console.log('POST /supply-issuance - Updating supply quantity:', { oldQty: supply[0].quantity, newQty: newQuantity });
      
      // Always update quantity (never delete — foreign key constraint)
      await connection.query(
        'UPDATE supplies SET quantity = ? WHERE id = ?',
        [Math.max(0, newQuantity), supplyID]
      );

      // Store supply info for PDF generation after commit
      item._supplyInfo = { supplyDescription: supply[0].supplyDescription, unit: supply[0].unit };
    }

    await connection.commit();
    console.log('POST /supply-issuance - Transaction committed successfully');

    // Log one entry per supply item
    for (const item of supplyItems) {
      try {
        await logUserAction(actorUserID, 'ISSUE_SUPPLY', { supplyID: item.supplyID, employeeID: employeeInternalID }, `Issued supply to "${employeeID}"`);
      } catch (logErr) {
        console.error('POST /supply-issuance - Log error (non-critical):', logErr.message);
      }
    }

    connection.release();

    // Fetch issuer info (the logged-in user)
    let issuerName = '';
    let issuerPosition = '';
    if (actorUserID) {
      try {
        const conn2 = await pool.getConnection();
        const [issuerRows] = await conn2.query(
          `SELECT u.name, e.position
           FROM users u
           LEFT JOIN employeemanagement e ON e.id = u.employeeInternalID
           WHERE u.id = ?`,
          [actorUserID]
        );
        conn2.release();
        if (issuerRows.length > 0) {
          issuerName = issuerRows[0].name || '';
          issuerPosition = issuerRows[0].position || '';
        }
      } catch (issuerErr) {
        console.error('POST /supply-issuance - Could not fetch issuer info:', issuerErr.message);
      }
    }

    // Fetch receiver info
    let receiverName = '';
    let receiverPosition = '';
    try {
      const conn3 = await pool.getConnection();
      const [receiverRows] = await conn3.query(
        `SELECT CONCAT(firstName, ' ', lastName) AS fullName, position FROM employeemanagement WHERE id = ?`,
        [employeeInternalID]
      );
      conn3.release();
      if (receiverRows.length > 0) {
        receiverName = receiverRows[0].fullName || '';
        receiverPosition = receiverRows[0].position || '';
      }
    } catch (recErr) {
      console.error('POST /supply-issuance - Could not fetch receiver info:', recErr.message);
    }

    // Generate one PDF for all supply items issued to this employee
    let pdfPath = null;
    try {
      pdfPath = await generateSupplyPdf({
        items: supplyItems.map(item => ({
          supplyQuantity: item.quantity,
          supplyUnit: item._supplyInfo?.unit || '',
          supplyDescription: item._supplyInfo?.supplyDescription || '',
        })),
        supplyIssuedBy: issuerName,
        supplyIssuedByPosition: issuerPosition,
        supplyReceivedBy: receiverName,
        supplyReceivedByposition: receiverPosition,
        supplyDateIssued: new Date(),
      });

      // Update all issuance records with the PDF path
      if (pdfPath) {
        const conn4 = await pool.getConnection();
        try {
          // Get the IDs of the records we just inserted (they should be the most recent ones for this employee)
          const [recentIssuances] = await conn4.query(
            `SELECT id FROM supply_issuance 
             WHERE employeeInternalID = ? 
             AND issuedByUserInternalID = ?
             AND pdfPath IS NULL
             ORDER BY issuanceDate DESC 
             LIMIT ?`,
            [employeeInternalID, actorUserID, supplyItems.length]
          );

          // Update each record with the PDF path
          for (const record of recentIssuances) {
            await conn4.query(
              'UPDATE supply_issuance SET pdfPath = ? WHERE id = ?',
              [pdfPath, record.id]
            );
          }
          console.log('POST /supply-issuance - Updated', recentIssuances.length, 'records with pdfPath:', pdfPath);
        } finally {
          conn4.release();
        }
      }
    } catch (pdfErr) {
      console.error('POST /supply-issuance - PDF generation error (non-critical):', pdfErr.message);
    }

    console.log('POST /supply-issuance - Success');
    res.status(201).json({ 
      message: 'Supplies issued successfully',
      pdfPath,
    });
  } catch (err) {
    console.error('POST /supply-issuance - Error:', err);
    if (connection) {
      try {
        await connection.rollback();
        console.log('POST /supply-issuance - Transaction rolled back');
      } catch (rollbackErr) {
        console.error('POST /supply-issuance - Rollback error:', rollbackErr);
      }
      connection.release();
    }
    res.status(500).json({ error: 'Failed to issue supplies: ' + err.message });
  }
});

// ---------------------------------------------------------------------------
// Auto-archival: mark documents nearing 5 years as "For Archival"
// Runs on startup and every 24 hours.
// Documents whose dateReceived is >= 4.5 years ago (within 6 months of the
// 5-year retention limit) are automatically flagged "For Archival".
// ---------------------------------------------------------------------------
const autoMarkForArchival = async () => {
  try {
    const [result] = await pool.query(
      `UPDATE documents
       SET docStatus = 'For Archival'
       WHERE docStatus NOT IN ('Archived', 'For Archival')
         AND dateReceived IS NOT NULL
         AND dateReceived <= DATE_SUB(NOW(), INTERVAL 4 YEAR + 6 MONTH)`
    );
    if (result.affectedRows > 0) {
      console.log(`[Auto-Archival] Marked ${result.affectedRows} document(s) as "For Archival".`);
    }
  } catch (err) {
    console.error('[Auto-Archival] Error:', err.message);
  }
};

// Run once on startup, then every 24 hours
autoMarkForArchival();
setInterval(autoMarkForArchival, 24 * 60 * 60 * 1000);

// ---------------------------------------------------------------------------
// Manual trigger for auto-archival (for testing)
// POST /admin/trigger-archival
// ---------------------------------------------------------------------------
app.post('/admin/trigger-archival', async (req, res) => {
  try {
    const [result] = await pool.query(
      `UPDATE documents
       SET docStatus = 'For Archival'
       WHERE docStatus NOT IN ('Archived', 'For Archival')
         AND dateReceived IS NOT NULL
         AND dateReceived <= DATE_SUB(NOW(), INTERVAL 4 YEAR + 6 MONTH)`
    );
    res.json({ success: true, affected: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Serve React frontend build (for LAN access by workmates)
// ---------------------------------------------------------------------------
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  // Catch-all: serve index.html for any non-API route (React Router support)
  app.get('*path', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
  console.log('✓ Serving frontend from dist/');
} else {
  console.warn('⚠ dist/ folder not found. Run "npm run build" in the project root to build the frontend.');
}

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`LAN access: http://10.91.130.241:${PORT}`);
  console.log(`WebSocket server ready at ws://localhost:${PORT}`);
});

