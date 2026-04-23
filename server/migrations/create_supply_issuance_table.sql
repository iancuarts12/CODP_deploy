-- Create supply_issuance table (single table for all issuances)
CREATE TABLE IF NOT EXISTS `supply_issuance` (
  `issuanceID` int(11) NOT NULL AUTO_INCREMENT,
  `employeeID` varchar(50) NOT NULL,
  `supplyID` int(11) NOT NULL,
  `supplyDescription` varchar(255) NOT NULL,
  `category` varchar(255) NOT NULL,
  `quantity` int(11) NOT NULL,
  `unit` varchar(50) NOT NULL,
  `issuedBy` int(11) NOT NULL,
  `issuanceDate` datetime DEFAULT current_timestamp(),
  `notes` text DEFAULT NULL,
  `transactionID` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`issuanceID`),
  KEY `idx_employee` (`employeeID`),
  KEY `idx_supply` (`supplyID`),
  KEY `idx_issued_by` (`issuedBy`),
  KEY `idx_transaction` (`transactionID`),
  KEY `idx_date` (`issuanceDate`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
