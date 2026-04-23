/**
 * One-time script: set userStatus = 'Active' for the admin user so they can log in again.
 * Run from project root: node server/activateAdmin.js
 * Use this if the admin account was deactivated (e.g. by mistake or via employee sync).
 */
import pool from './db.js';

async function main() {
  try {
    const [result] = await pool.query(
      "UPDATE users SET userStatus = 'Active' WHERE username = 'admin'"
    );
    console.log('Done. Rows updated:', result.affectedRows);
    if (result.affectedRows === 0) {
      console.log("No user with username 'admin' was found. Check the username in the database.");
    } else {
      console.log("Admin account is now Active. You can log in.");
    }
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();
