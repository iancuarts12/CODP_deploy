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
       1. Add ipAddress column to activitylog if missing
    ------------------------------------------------------- */
    try {
      await conn.query(
        'ALTER TABLE activitylog ADD COLUMN ipAddress VARCHAR(45) DEFAULT NULL'
      );
      console.log('✓ Added ipAddress column to activitylog');
    } catch (e) {
      if (!e.message.includes('Duplicate column name')) {
        console.log('⚠ activitylog.ipAddress:', e.message);
      } else {
        console.log('ℹ ipAddress column already exists');
      }
    }

    /* -------------------------------------------------------
       2. Add indexes to activitylog for better performance
    ------------------------------------------------------- */
    try {
      await conn.query('ALTER TABLE activitylog ADD INDEX idx_dateAndTime (dateAndTime)');
      console.log('✓ Added index on dateAndTime');
    } catch (e) {
      if (!e.message.includes('Duplicate key name')) {
        console.log('⚠ dateAndTime index:', e.message);
      }
    }

    try {
      await conn.query('ALTER TABLE activitylog ADD INDEX idx_userID (userID)');
      console.log('✓ Added index on userID');
    } catch (e) {
      if (!e.message.includes('Duplicate key name')) {
        console.log('⚠ userID index:', e.message);
      }
    }

    try {
      await conn.query('ALTER TABLE activitylog ADD INDEX idx_action (action)');
      console.log('✓ Added index on action');
    } catch (e) {
      if (!e.message.includes('Duplicate key name')) {
        console.log('⚠ action index:', e.message);
      }
    }

    /* -------------------------------------------------------
       3. Migrate data from user_logs to activitylog
    ------------------------------------------------------- */
    const [userLogsCount] = await conn.query('SELECT COUNT(*) as count FROM user_logs');
    console.log(`\nℹ Found ${userLogsCount[0].count} records in user_logs`);

    if (userLogsCount[0].count > 0) {
      await conn.query(`
        INSERT INTO activitylog (userID, action, details, dateAndTime, ipAddress)
        SELECT userID, action, details, timestamp, ipAddress
        FROM user_logs
      `);
      console.log(`✓ Migrated ${userLogsCount[0].count} records from user_logs to activitylog`);
    }

    /* -------------------------------------------------------
       4. Migrate data from activity_logs to activitylog (if any)
    ------------------------------------------------------- */
    const [activityLogsCount] = await conn.query('SELECT COUNT(*) as count FROM activity_logs');
    console.log(`\nℹ Found ${activityLogsCount[0].count} records in activity_logs`);

    if (activityLogsCount[0].count > 0) {
      // First check the structure of activity_logs
      const [activityLogsDesc] = await conn.query('DESCRIBE activity_logs');
      console.log('activity_logs structure:', activityLogsDesc.map(c => c.Field).join(', '));
      
      await conn.query(`
        INSERT INTO activitylog (userID, action, details, dateAndTime, ipAddress)
        SELECT userID, action, details, timestamp, ipAddress
        FROM activity_logs
      `);
      console.log(`✓ Migrated ${activityLogsCount[0].count} records from activity_logs to activitylog`);
    }

    /* -------------------------------------------------------
       5. Verify the migration
    ------------------------------------------------------- */
    const [finalCount] = await conn.query('SELECT COUNT(*) as count FROM activitylog');
    console.log(`\n✓ Total records in activitylog: ${finalCount[0].count}`);

    /* -------------------------------------------------------
       6. Drop the old tables
    ------------------------------------------------------- */
    console.log('\n⚠ Dropping old tables...');
    await conn.query('DROP TABLE IF EXISTS user_logs');
    console.log('✓ Dropped user_logs table');

    await conn.query('DROP TABLE IF EXISTS activity_logs');
    console.log('✓ Dropped activity_logs table');

    /* -------------------------------------------------------
       7. Show final activitylog structure
    ------------------------------------------------------- */
    const [activityLogDesc] = await conn.query('DESCRIBE activitylog');
    console.log('\n=== FINAL ACTIVITYLOG TABLE STRUCTURE ===');
    activityLogDesc.forEach(col =>
      console.log(`${col.Field}: ${col.Type} ${col.Null === 'NO' ? 'NOT NULL' : 'NULL'} ${col.Key ? `[${col.Key}]` : ''}`)
    );

    console.log('\n✓ Migration completed successfully!');
    console.log('✓ All activity logs are now unified in the activitylog table');
  } catch (err) {
    console.error('✗ Migration failed:', err.message);
    console.error(err);
  } finally {
    if (conn) conn.release();
    process.exit(0);
  }
})();
