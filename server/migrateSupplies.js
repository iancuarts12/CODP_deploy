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
       Fix supplies table- add createdAt column
    ------------------------------------------------------- */
   try {
      await conn.query(`
        ALTER TABLE supplies 
        ADD COLUMN createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      `);
     console.log('✓ Added createdAt and updatedAt columns to supplies table');
    } catch (e) {
     if (e.message.includes('Duplicate column name')) {
       console.log('✓ Timestamp columns already exist in supplies table');
      } else {
       console.log('⚠ supplies timestamp columns:', e.message);
      }
    }

    /* -------------------------------------------------------
       Show current supplies data
    ------------------------------------------------------- */
   const [supplies] = await conn.query('SELECT * FROM supplies ORDER BY supplyID');
   console.log('\n=== CURRENT SUPPLIES DATA ===');
   console.log(`Total supplies: ${supplies.length}`);
    supplies.forEach(supply => {
     console.log(`- ID: ${supply.supplyID}, Description: "${supply.supplyDescription}", Qty: ${supply.quantity}, Unit: ${supply.unit}`);
    });

   console.log('\n✓ Supplies migration completed successfully');
  } catch (err) {
   console.error('✗ Migration failed:', err.message);
  } finally {
   if (conn) conn.release();
    process.exit(0);
  }
})();
