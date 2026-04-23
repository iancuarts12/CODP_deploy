import pool from './db.js';

(async () => {
  let conn;
  try {
    conn = await pool.getConnection();
    console.log('Connected to database');

    // Check if requirePasswordChange column exists
    const [columns] = await conn.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'users' 
      AND COLUMN_NAME = 'requirePasswordChange'
    `);

    if (columns.length === 0) {
      console.log('Adding requirePasswordChange column to users table...');
      
      await conn.query(`
        ALTER TABLE users 
        ADD COLUMN requirePasswordChange TINYINT(1) DEFAULT 0 
        AFTER passwordHash
      `);
      
      console.log('✓ requirePasswordChange column added successfully');
      console.log('  - Default value: 0 (false)');
      console.log('  - This column tracks if user needs to change password after reset');
    } else {
      console.log('✓ requirePasswordChange column already exists');
    }

    console.log('\n✓ Migration completed successfully');
  } catch (err) {
    console.error('✗ Migration failed:', err.message);
  } finally {
    if (conn) conn.release();
    process.exit(0);
  }
})();
