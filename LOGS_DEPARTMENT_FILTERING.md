# Logs Department Filtering Implementation

## Overview
Implemented department-based filtering for the activity logs system, ensuring users only see logs from their assigned department (except superadmins who see all logs).

## Changes Made

### 1. Server-Side Changes (server/index.js)

#### Logs Endpoint (`/logs`)
- Added department filtering to the GET `/logs` endpoint
- Superadmin users see logs from all departments
- Other users only see logs from their assigned department

```javascript
// Add department filter - superadmin sees all, others see only their department
if (userRole !== 'superadmin' && userDepartmentID) {
  query += ' WHERE u.departmentID = ?';
  queryParams.push(userDepartmentID);
}
```

#### logUserAction Function
- Updated to fetch and use the actual user's departmentID instead of hardcoded value
- Changed from `departmentID: 1` to dynamically fetched `userDepartmentID`
- Ensures logs are correctly associated with the user's department

#### broadcastNewLog Function
- Added `departmentID` to the WebSocket broadcast payload
- Allows frontend to filter real-time log updates by department

### 2. Frontend Changes (src/pages/admin/Logs.jsx)

#### WebSocket Message Handler
- Added client-side filtering for incoming WebSocket messages
- Checks user role and department before adding logs to the display
- Superadmin sees all real-time updates
- Other users only see updates from their department

```javascript
// Filter by department - superadmin sees all, others see only their department
const userRole = localStorage.getItem('userRole');
const userDepartmentID = localStorage.getItem('departmentID');

if (userRole !== 'superadmin' && userDepartmentID && incoming.departmentID) {
  if (String(incoming.departmentID) !== String(userDepartmentID)) {
    return; // Skip this log
  }
}
```

## How It Works

### Department Filtering Logic

1. **Initial Load:**
   - Server filters logs based on user's role and department
   - Superadmin: Sees all logs from all departments
   - Other roles: Only see logs from their assigned department

2. **Real-Time Updates (WebSocket):**
   - Server broadcasts all new logs with departmentID included
   - Frontend filters incoming logs based on user's role and department
   - Ensures real-time updates respect department boundaries

### Header Propagation

The existing `getHeaders()` function in apiClient.js automatically includes:
- `x-user-id`: Current user's ID
- `x-user-role`: Current user's role (superadmin, admin, etc.)
- `x-department-id`: Current user's department ID

These headers are used by the server to filter logs appropriately.

## Testing Recommendations

1. **Test as Superadmin:**
   - View logs page
   - Verify logs from all departments are visible
   - Perform an action and verify real-time log appears

2. **Test as Regular User:**
   - View logs page
   - Verify only logs from user's department are visible
   - Perform an action and verify real-time log appears
   - Verify logs from other departments don't appear

3. **Test Real-Time Updates:**
   - Open logs page as two different users from different departments
   - Perform actions as each user
   - Verify each user only sees their department's logs in real-time

## Files Modified

1. `server/index.js`:
   - Updated `/logs` endpoint with department filtering
   - Updated `logUserAction` to use actual user departmentID
   - Updated `broadcastNewLog` to include departmentID in payload

2. `src/pages/admin/Logs.jsx`:
   - Added department filtering to WebSocket message handler

## Compatibility

This implementation:
- Maintains backward compatibility with existing code
- No database schema changes required
- No changes to apiClient.js needed (already uses getHeaders())
- Follows the same pattern as document and supplies report filtering
