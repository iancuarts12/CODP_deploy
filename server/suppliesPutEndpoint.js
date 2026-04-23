// PUT /supplies/:supplyID - Update supply (with zero-quantity deletion and duplicate merging)
app.put('/supplies/:supplyID', async (req, res) => {
  try {
   const { supplyID } = req.params;
   const { supplyDescription, category, unit, quantity } = req.body;
   const actorUserID = req.headers['x-user-id'] || null;

   if (!supplyDescription || !category || !unit || quantity === undefined) {
     return res.status(400).json({ error: 'Missing required fields' });
    }

   const connection= await pool.getConnection();

    // Get old values for logging
   const [oldSupply] = await connection.query(
      'SELECT * FROM supplies WHERE supplyID = ?',
      [supplyID]
    );

   if (oldSupply.length === 0) {
     connection.release();
     return res.status(404).json({ error: 'Supply not found' });
    }

    // FEATURE 1: If quantity is 0 or less, delete the supply
   if (parseInt(quantity) <= 0) {
      // Log before deletion
      await connection.query(
        `INSERT INTO activitylogs (actorUserID, action, targetTable, targetID, details, timestamp)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [
          actorUserID,
          'DELETE',
          'supplies',
          supplyID,
          JSON.stringify({
           reason: 'Quantity reached zero',
            deletedSupply: oldSupply[0]
          })
        ]
      );

      await connection.query(
        `DELETE FROM supplies WHERE supplyID = ?`,
        [supplyID]
      );

     connection.release();
      
     return res.json({ 
       message: 'Supply deleted (quantity reached zero)',
        deleted: true
      });
    }

    // FEATURE 2: Check if description was changed to match another existing supply
   const [duplicateCheck] = await connection.query(
      `SELECT supplyID, quantity FROM supplies 
       WHERE LOWER(supplyDescription) = LOWER(?) AND category = ? AND supplyID != ?`,
      [supplyDescription.trim(), category, supplyID]
    );

   if (duplicateCheck.length > 0) {
      // Merge with existing supply
     const targetSupply = duplicateCheck[0];
     const newTotalQty = targetSupply.quantity + parseInt(quantity);
      
      // Update the target supply with merged quantity
      await connection.query(
        `UPDATE supplies SET quantity = ? WHERE supplyID = ?`,
        [newTotalQty, targetSupply.supplyID]
      );
      
      // Delete the current supply (as it's now merged)
      await connection.query(
        `DELETE FROM supplies WHERE supplyID = ?`,
        [supplyID]
      );
      
      // Log the merge
      await connection.query(
        `INSERT INTO activitylogs (actorUserID, action, targetTable, targetID, details, timestamp)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [
          actorUserID,
          'UPDATE',
          'supplies',
          targetSupply.supplyID,
          JSON.stringify({
            action: 'Merged supplies',
           mergedFrom: supplyID,
           mergedInto: targetSupply.supplyID,
            oldQty: targetSupply.quantity,
            addedQty: quantity,
            newQty: newTotalQty
          })
        ]
      );

     connection.release();
      
     return res.json({ 
       message: 'Supply merged with existing supply',
       merged: true,
        supplyID: targetSupply.supplyID
      });
    }

    // Normal update - no deletion or merging needed
    await connection.query(
      `UPDATE supplies 
       SET supplyDescription= ?, category = ?, unit = ?, quantity = ?
       WHERE supplyID = ?`,
      [supplyDescription.trim(), category, unit, parseInt(quantity), supplyID]
    );

    // Log the action
    await connection.query(
      `INSERT INTO activitylogs (actorUserID, action, targetTable, targetID, details, timestamp)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        actorUserID,
        'UPDATE',
        'supplies',
        supplyID,
        JSON.stringify({
          old: oldSupply[0],
          new: { supplyDescription, category, unit, quantity }
        })
      ]
    );

   connection.release();

    // Broadcast to WebSocket clients
    // broadcastLogUpdate(); // TODO: Implement broadcastLogUpdate function

   res.json({ message: 'Supply updated successfully' });
  } catch (err) {
   console.error('Error updating supply:', err);
   res.status(500).json({ error: 'Failed to update supply' });
  }
});
