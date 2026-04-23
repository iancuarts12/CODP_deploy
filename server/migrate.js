import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'edpdatabase',
});

(async () => {
  let conn;

  try {
    conn = await pool.getConnection();
    console.log('✓ Connected to database');

    /* -------------------------------------------------------
       0. Fix database and table collations - FORCEFUL
    ------------------------------------------------------- */
    try {
      await conn.query('ALTER DATABASE edpdatabase CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
      console.log('✓ Set database collation to utf8mb4_unicode_ci');
    } catch (e) {
      console.log('⚠ Database collation:', e.message);
    }

    // Fix each table individually
    const tables = ['users', 'employeemanagement', 'documents'];
    for (const table of tables) {
      try {
        await conn.query(`ALTER TABLE ${table} CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        console.log(`✓ Fixed ${table} table collation`);
      } catch (e) {
        console.log(`⚠ ${table} collation:`, e.message);
      }
    }

    // Specifically fix the employeeID column in employeemanagement
    try {
      await conn.query(`
        ALTER TABLE employeemanagement 
        MODIFY employeeID VARCHAR(50) 
        CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      console.log('✓ Fixed employeemanagement.employeeID collation specifically');
    } catch (e) {
      console.log('⚠ employeeID column fix:', e.message);
    }

    /* -------------------------------------------------------
       Rest of your existing migration code...
    ------------------------------------------------------- */
    try {
      await conn.query('ALTER TABLE users DROP COLUMN position');
      console.log('✓ Removed `position` column from users table');
    } catch (e) {
      if (!e.message.includes('check that column/key exists')) {
        console.log('⚠ users.position:', e.message);
      }
    }

    try {
      await conn.query('ALTER TABLE users ADD COLUMN lastLogin DATETIME DEFAULT NULL');
      console.log('✓ Added `lastLogin` column to users table');
    } catch (e) {
      if (!e.message.includes('Duplicate column name')) {
        console.log('⚠ users.lastLogin:', e.message);
      }
    }

    try {
      await conn.query(`
        ALTER TABLE employeemanagement
        ADD CONSTRAINT uq_employeemanagement_employeeID UNIQUE (employeeID)
      `);
      console.log('✓ Added UNIQUE constraint on employeemanagement.employeeID');
    } catch (e) {
      if (!e.message.includes('Duplicate key name')) {
        console.log('⚠ employeemanagement.employeeID unique:', e.message);
      }
    }

    try {
      await conn.query('SELECT 1 FROM employeemanagement LIMIT 1');
      console.log('✓ employeemanagement table verified');
    } catch (e) {
      console.log('⚠ employeemanagement check failed:', e.message);
    }

    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS documents (
          docID VARCHAR(50) PRIMARY KEY,
          nameSender VARCHAR(255),
          receivedByUserID INT(11),
          receivedByName VARCHAR(255),
          dateReceived DATE,
          datePassed DATE,
          docType VARCHAR(100),
          subjects TEXT,
          docStatus VARCHAR(50) DEFAULT 'Ongoing',
          docDescription TEXT,
          referenCode VARCHAR(100),
          fileUpload VARCHAR(500)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      console.log('✓ Documents table created/verified');
    } catch (e) {
      console.log('⚠ documents table creation:', e.message);
    }

    try {
      await conn.query('ALTER TABLE documents CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
      console.log('✓ Fixed documents table collation');
    } catch (e) {
      if (!e.message.includes("doesn't exist")) {
        console.log('⚠ documents collation:', e.message);
      }
    }

    // Change photo column from LONGBLOB to VARCHAR to store file paths
    try {
      await conn.query(`
        ALTER TABLE users 
        MODIFY photo VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
      `);
      console.log('✓ Changed users.photo column from LONGBLOB to VARCHAR(500)');
    } catch (e) {
      if (!e.message.includes('Duplicate column name') && !e.message.includes('check that column/key exists')) {
        console.log('⚠ users.photo column modification:', e.message);
      }
    }

    // Add createdAt column to properties table if it doesn't exist
    try {
      await conn.query(`
        ALTER TABLE properties 
        ADD COLUMN createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      `);
      console.log('✓ Added createdAt column to properties table');
    } catch (e) {
      if (e.message.includes('Duplicate column name')) {
        console.log('✓ createdAt column already exists in properties table');
      } else {
        console.log('⚠ properties.createdAt column:', e.message);
      }
    }

    // Add createdAt column to documents table if it doesn't exist
    try {
      await conn.query(`
        ALTER TABLE documents 
        ADD COLUMN createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      `);
      console.log('✓ Added createdAt column to documents table');
    } catch (e) {
      if (e.message.includes('Duplicate column name')) {
        console.log('✓ createdAt column already exists in documents table');
      } else {
        console.log('⚠ documents.createdAt column:', e.message);
      }
    }

    // Add UNIQUE constraint to contactNumber in employeemanagement table
    try {
      await conn.query(`
        ALTER TABLE employeemanagement
        ADD CONSTRAINT uq_employeemanagement_contactNumber UNIQUE (contactNumber)
      `);
      console.log('✓ Added UNIQUE constraint on employeemanagement.contactNumber');
    } catch (e) {
      if (!e.message.includes('Duplicate key name')) {
        console.log('⚠ employeemanagement.contactNumber unique:', e.message);
      }
    }

    // Modify createdAt column in employeemanagement to auto-populate
    try {
      await conn.query(`
        ALTER TABLE employeemanagement
        MODIFY createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      `);
      console.log('✓ Updated employeemanagement.createdAt to auto-populate');
    } catch (e) {
      console.log('⚠ employeemanagement.createdAt modification:', e.message);
    }

    // Show collations for verification
    console.log('\n=== CHECKING COLLATIONS ===');
    const [empCols] = await conn.query("SHOW FULL COLUMNS FROM employeemanagement WHERE Field = 'employeeID'");
    console.log('employeemanagement.employeeID collation:', empCols[0]?.Collation);
    
    const [docCols] = await conn.query("SHOW FULL COLUMNS FROM documents WHERE Field = 'receivedByUserID'");
    console.log('documents.receivedByUserID type:', docCols[0]?.Type, 'collation:', docCols[0]?.Collation);

    /* -------------------------------------------------------
       Fix supplies table auto-increment issue
    ------------------------------------------------------- */
    try {
      // Check if supplies table exists
      const [tables] = await conn.query("SHOW TABLES LIKE 'supplies'");
      if (tables.length > 0) {
        console.log('✓ supplies table exists');

        // Check for supplyID = 0 rows that would conflict with AUTO_INCREMENT
        const [zeroRows] = await conn.query('SELECT COUNT(*) as count FROM supplies WHERE supplyID = 0');
        if (zeroRows[0].count > 0) {
          console.log(`⚠ Found ${zeroRows[0].count} rows with supplyID = 0, renumbering...`);
          
          // Get max current supplyID
          const [maxId] = await conn.query('SELECT MAX(supplyID) as maxId FROM supplies');
          let nextId = (maxId[0].maxId || 0) + 1;
          
          // Update supplyID = 0 rows with unique IDs
          const [rowsToUpdate] = await conn.query('SELECT supplyID FROM supplies WHERE supplyID = 0 ORDER BY supplyDescription');
          for (const row of rowsToUpdate) {
            await conn.query('UPDATE supplies SET supplyID = ? WHERE supplyID = 0 LIMIT 1', [nextId]);
            nextId++;
          }
          console.log(`✓ Renumbered ${rowsToUpdate.length} supplies with supplyID = 0`);
        }

        // Now make supplyID AUTO_INCREMENT PRIMARY KEY
        await conn.query(`
          ALTER TABLE supplies 
          MODIFY supplyID INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY
        `);
        console.log('✓ Fixed supplies.supplyID to AUTO_INCREMENT PRIMARY KEY');
      } else {
        console.log('⚠ supplies table does not exist, skipping fix');
      }
    } catch (e) {
      console.log('⚠ supplies table fix:', e.message);
    }

    /* -------------------------------------------------------
       Create activitylogs table for detailed activity logging
    ------------------------------------------------------- */
    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS activitylogs (
          logID INT(11) NOT NULL AUTO_INCREMENT,
          actorUserID INT(11) DEFAULT NULL,
          action VARCHAR(255) DEFAULT NULL,
          targetTable VARCHAR(255) DEFAULT NULL,
          targetID VARCHAR(255) DEFAULT NULL,
          details TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (logID)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
      `);
      console.log('✓ Created activitylogs table for detailed activity logging');
    } catch (e) {
      console.log('⚠ activitylogs table creation:', e.message);
    }

    // Add updatedAt column to ics table if it doesn't exist
    try {
      await conn.query(`
        ALTER TABLE ics 
        ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      `);
      console.log('✓ Added updatedAt column to ics table');
    } catch (e) {
      if (e.message.includes('Duplicate column name')) {
        console.log('✓ updatedAt column already exists in ics table');
      } else {
        console.log('⚠ ics.updatedAt column:', e.message);
      }
    }

    console.log('\n✓ Database migration completed successfully');
  } catch (err) {
    console.error('✗ Migration failed:', err.message);
  } finally {
    if (conn) conn.release();
    process.exit(0);
  }
})();