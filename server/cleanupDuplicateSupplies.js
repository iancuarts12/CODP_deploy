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
       Merge duplicate supplies with same description
    ------------------------------------------------------- */
  console.log('\n=== CHECKING FOR DUPLICATE SUPPLIES ===');
    
    // Find and merge duplicates
  const [allSupplies] = await conn.query(
      `SELECT supplyID, supplyDescription, category, unit, quantity 
       FROM supplies 
       ORDER BY category, LOWER(supplyDescription), supplyID`
    );

  const grouped = {};
   allSupplies.forEach(supply => {
    const key = `${supply.category}|${supply.supplyDescription.toLowerCase()}`;
    if (!grouped[key]) {
       grouped[key] = [];
      }
     grouped[key].push(supply);
    });

   let mergedCount = 0;
   for (const [key, supplies] of Object.entries(grouped)) {
    if (supplies.length > 1) {
      const [category, desc] = key.split('|');
      console.log(`\n⚠ Found ${supplies.length} duplicates for "${desc}" in category "${category}":`);
       
        // Keep first one, merge others into it
      const primary = supplies[0];
       let totalQty = primary.quantity;
       
       for (let i = 1; i < supplies.length; i++) {
         totalQty += supplies[i].quantity;
        console.log(`  - Merging ID ${supplies[i].supplyID} (qty: ${supplies[i].quantity})`);
          
          // Delete the duplicate
         await conn.query('DELETE FROM supplies WHERE supplyID = ?', [supplies[i].supplyID]);
        mergedCount++;
        }
       
        // Update primary with total quantity
       await conn.query(
          `UPDATE supplies SET quantity = ? WHERE supplyID = ?`,
          [totalQty, primary.supplyID]
        );
      console.log(`  ✓ Primary ID ${primary.supplyID} updated to qty: ${totalQty}`);
      }
    }

  console.log(`\n✓ Merged ${mergedCount} duplicate supplies`);

    /* -------------------------------------------------------
       Show final state
    ------------------------------------------------------- */
  const [finalSupplies] = await conn.query(
      `SELECT supplyID, supplyDescription, category, unit, quantity, createdAt, updatedAt 
       FROM supplies 
       ORDER BY category, LOWER(supplyDescription)`
    );

  console.log('\n=== FINAL SUPPLIES DATA ===');
  console.log(`Total unique supplies: ${finalSupplies.length}`);
   finalSupplies.forEach(supply => {
    console.log(`- ID: ${supply.supplyID}, "${supply.supplyDescription}" (${supply.category}), Qty: ${supply.quantity} ${supply.unit}`);
    });

  console.log('\n✓ Supplies cleanup completed successfully');
  } catch (err) {
  console.error('✗ Migration failed:', err.message);
  } finally {
  if (conn) conn.release();
    process.exit(0);
  }
})();
