// POST /supplies - Add new supply (with duplicate check and quantity merging)
app.post('/supplies', async (req, res) => {
  try {
   const { supplyDescription, category, unit, quantity } = req.body;
   const actorUserID = req.headers['x-user-id'] || null;

   if (!supplyDescription || !category || !unit || quantity === undefined) {
     return res.status(400).json({ error: 'Missing required fields' });
    }

   const connection= await pool.getConnection();
    
    // Check if supply with same description already exists (case-insensitive)
   const [existingSupply] = await connection.query(
      `SELECT supplyID, quantity FROM supplies 
       WHERE LOWER(supplyDescription) = LOWER(?) AND category = ?`,
      [supplyDescription.trim(), category]
    );

    let supplyID;
    let isNewSupply = false;

   if (existingSupply.length > 0) {
      // Supply exists - merge quantities
     const existingQty = existingSupply[0].quantity || 0;
     const newTotalQty = existingQty + parseInt(quantity);
      
      await connection.query(
        `UPDATE supplies SET quantity = ? WHERE supplyID = ?`,
        [newTotalQty, existingSupply[0].supplyID]
      );
      
      supplyID = existingSupply[0].supplyID;
     console.log(`Merged supply: ID ${supplyID}, old qty ${existingQty}, added ${quantity}, new qty ${newTotalQty}`);
    } else {
      // New supply - insert as usual
     const [result] = await connection.query(
        `INSERT INTO supplies (supplyDescription, category, unit, quantity) 
         VALUES (?, ?, ?, ?)`,
        [supplyDescription.trim(), category, unit, parseInt(quantity)]
      );

      supplyID = result.insertId;
      isNewSupply = true;
    }

    // Log the action
    await connection.query(
      `INSERT INTO activitylogs (actorUserID, action, targetTable, targetID, details, timestamp)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        actorUserID,
        isNewSupply ? 'CREATE' : 'UPDATE',
        'supplies',
        supplyID,
        JSON.stringify({ 
          supplyDescription, 
          category, 
          unit, 
          quantity,
         merged: !isNewSupply 
        })
      ]
    );

   connection.release();

    // Broadcast to WebSocket clients
    // broadcastLogUpdate(); // TODO: Implement broadcastLogUpdate function

   res.status(201).json({ 
     message: isNewSupply ? 'Supply added successfully' : 'Quantity merged with existing supply',
      supplyID,
     merged: !isNewSupply
    });
  } catch (err) {
   console.error('Error adding supply:', err);
   res.status(500).json({ error: 'Failed to add supply' });
  }
});
