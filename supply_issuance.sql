-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: mysql
-- Generation Time: Apr 22, 2026 at 06:56 AM
-- Server version: 8.0.45
-- PHP Version: 8.3.26

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `edpdatabase`
--

-- --------------------------------------------------------

--
-- Table structure for table `supply_issuance`
--

CREATE TABLE `supply_issuance` (
  `id` int NOT NULL,
  `employeeInternalID` int NOT NULL,
  `supplyInternalID` int NOT NULL,
  `departmentID` int NOT NULL DEFAULT '1',
  `supplyDescription` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `category` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `quantity` int NOT NULL,
  `unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `issuedByUserInternalID` int NOT NULL,
  `issuanceDate` datetime DEFAULT CURRENT_TIMESTAMP,
  `transactionID` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `pdfPath` varchar(500) COLLATE utf8mb4_general_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `supply_issuance`
--

INSERT INTO `supply_issuance` (`id`, `employeeInternalID`, `supplyInternalID`, `departmentID`, `supplyDescription`, `category`, `quantity`, `unit`, `issuedByUserInternalID`, `issuanceDate`, `transactionID`, `pdfPath`) VALUES
(11, 28, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-16 10:48:34', NULL, NULL),
(12, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 8, 'bottles', 1, '2026-04-20 23:49:02', NULL, NULL),
(13, 1, 24, 1, 'Long Folder', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-20 23:49:02', NULL, NULL),
(14, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-20 23:49:02', NULL, NULL),
(15, 1, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 1, 'boxes', 1, '2026-04-20 23:49:02', NULL, NULL),
(16, 1, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-20 23:49:02', NULL, NULL),
(17, 1, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-20 23:49:02', NULL, NULL),
(18, 1, 26, 1, '9V Battery', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-21 15:47:19', NULL, '/storage/supplies/SUPPLY-1776757639252.pdf'),
(19, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 3, 'bottles', 1, '2026-04-21 15:50:57', NULL, '/storage/supplies/SUPPLY-1776757857854.pdf'),
(20, 2, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-21 15:55:12', NULL, '/storage/supplies/SUPPLY-1776758112132.pdf'),
(21, 1, 26, 1, '9V Battery', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-21 15:57:08', NULL, '/storage/supplies/SUPPLY-1776758228733.pdf'),
(22, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 1, 'bottles', 1, '2026-04-21 15:58:00', NULL, '/storage/supplies/SUPPLY-1776758280061.pdf'),
(23, 4, 24, 1, 'Long Folder', 'Consumable Office Items', 3, 'pcs', 1, '2026-04-21 16:02:04', NULL, '/storage/supplies/SUPPLY-1776758524173.pdf'),
(24, 1, 26, 1, '9V Battery', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-21 16:07:11', NULL, '/storage/supplies/SUPPLY-1776758831664.pdf'),
(25, 8, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 3, 'boxes', 1, '2026-04-21 16:10:27', NULL, '/storage/supplies/SUPPLY-1776759027245.pdf'),
(26, 6, 17, 1, 'Pencil Sharpener', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-21 16:11:34', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(27, 6, 15, 1, 'Calculator', 'Non-Consumable Office Items', 3, 'pcs', 1, '2026-04-21 16:11:34', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(28, 6, 32, 1, 'Stamp Ink', 'Consumable Office Items', 3, 'bottles', 1, '2026-04-21 16:11:35', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(29, 6, 25, 1, 'Short Folder', 'Consumable Office Items', 6, 'pcs', 1, '2026-04-21 16:11:35', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(30, 6, 21, 1, 'Stapler', 'Non-Consumable Office Items', 4, 'pcs', 1, '2026-04-21 16:11:35', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(31, 6, 2, 1, 'Blue Ballpen', 'Writing Instruments', 11, 'pcs', 1, '2026-04-21 16:11:35', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(32, 6, 22, 1, 'Stapler Remover', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-21 16:11:35', NULL, '/storage/supplies/SUPPLY-1776759095130.pdf'),
(33, 1, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-21 16:19:38', NULL, '/storage/supplies/SUPPLY-1776759578410.pdf'),
(34, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 08:08:07', NULL, NULL),
(35, 1, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 08:26:45', NULL, '/storage/supplies/SUPPLY-1776817605932.pdf'),
(36, 1, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 3, 'boxes', 1, '2026-04-22 08:31:25', NULL, '/storage/supplies/SUPPLY-1776817885831.pdf'),
(37, 7, 18, 1, '2-hole Puncher', 'Non-Consumable Office Items', 1, 'pcs', 1, '2026-04-22 08:34:32', NULL, '/storage/supplies/SUPPLY-1776818072287.pdf'),
(38, 2, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 08:58:20', NULL, '/storage/supplies/SUPPLY-1776819500266.pdf'),
(39, 2, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 08:58:20', NULL, '/storage/supplies/SUPPLY-1776819500266.pdf'),
(40, 2, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 3, 'boxes', 1, '2026-04-22 08:58:20', NULL, '/storage/supplies/SUPPLY-1776819500266.pdf'),
(41, 2, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 3, 'pcs', 1, '2026-04-22 08:58:20', NULL, '/storage/supplies/SUPPLY-1776819500266.pdf'),
(42, 2, 15, 1, 'Calculator', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-22 08:58:20', NULL, '/storage/supplies/SUPPLY-1776819500266.pdf'),
(43, 3, 26, 1, '9V Battery', 'Consumable Office Items', 4, 'pcs', 1, '2026-04-22 09:05:51', NULL, NULL),
(44, 3, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:06:29', NULL, NULL),
(45, 3, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 1, 'bottles', 1, '2026-04-22 09:06:29', NULL, NULL),
(46, 3, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:06:29', NULL, NULL),
(47, 3, 24, 1, 'Long Folder', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 09:06:29', NULL, NULL),
(48, 3, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 09:06:29', NULL, NULL),
(49, 2, 26, 1, '9V Battery', 'Consumable Office Items', 4, 'pcs', 1, '2026-04-22 09:08:28', NULL, '/storage/supplies/SUPPLY-1776820108926.pdf'),
(50, 4, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 6, 'bottles', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(51, 4, 24, 1, 'Long Folder', 'Consumable Office Items', 6, 'pcs', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(52, 4, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 1, 'boxes', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(53, 4, 32, 1, 'Stamp Ink', 'Consumable Office Items', 3, 'bottles', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(54, 4, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 2, 'boxes', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(55, 4, 9, 1, 'Rewritable DVD-RW', 'Discs, Cassettes, and Flashdrives', 2, 'spindle', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(56, 4, 23, 1, 'Tape Dispenser', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:09:41', NULL, '/storage/supplies/SUPPLY-1776820181642.pdf'),
(57, 3, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(58, 3, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(59, 3, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(60, 3, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(61, 3, 32, 1, 'Stamp Ink', 'Consumable Office Items', 2, 'bottles', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(62, 3, 9, 1, 'Rewritable DVD-RW', 'Discs, Cassettes, and Flashdrives', 2, 'spindle', 1, '2026-04-22 09:14:36', NULL, '/storage/supplies/SUPPLY-1776820477033.pdf'),
(63, 1, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:15:33', NULL, '/storage/supplies/SUPPLY-1776820533271.pdf'),
(64, 1, 24, 1, 'Long Folder', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 09:15:33', NULL, '/storage/supplies/SUPPLY-1776820533271.pdf'),
(65, 1, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 3, 'boxes', 1, '2026-04-22 09:15:33', NULL, '/storage/supplies/SUPPLY-1776820533271.pdf'),
(66, 2, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:24:06', NULL, '/storage/supplies/SUPPLY-1776821046996.pdf'),
(67, 2, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:24:06', NULL, '/storage/supplies/SUPPLY-1776821046996.pdf'),
(68, 2, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 2, 'bottles', 1, '2026-04-22 09:24:06', NULL, '/storage/supplies/SUPPLY-1776821046996.pdf'),
(69, 2, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 2, 'boxes', 1, '2026-04-22 09:24:06', NULL, '/storage/supplies/SUPPLY-1776821046996.pdf'),
(70, 2, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:24:06', NULL, '/storage/supplies/SUPPLY-1776821046996.pdf'),
(71, 1, 26, 1, '9V Battery', 'Consumable Office Items', 3, 'pcs', 1, '2026-04-22 09:27:13', NULL, '/storage/supplies/SUPPLY-1776821233748.pdf'),
(72, 1, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 3, 'boxes', 1, '2026-04-22 09:27:13', NULL, '/storage/supplies/SUPPLY-1776821233748.pdf'),
(73, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 8, 'pcs', 1, '2026-04-22 09:27:13', NULL, '/storage/supplies/SUPPLY-1776821233748.pdf'),
(74, 2, 26, 1, '9V Battery', 'Consumable Office Items', 1, 'pcs', 1, '2026-04-22 09:30:06', NULL, NULL),
(75, 2, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:30:06', NULL, NULL),
(76, 2, 31, 1, 'Standard #35 Staple Wire', 'Consumable Office Items', 1, 'boxes', 1, '2026-04-22 09:30:06', NULL, NULL),
(77, 2, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:30:06', NULL, NULL),
(78, 2, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:33:11', NULL, NULL),
(79, 2, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 2, 'boxes', 1, '2026-04-22 09:33:11', NULL, NULL),
(80, 2, 11, 1, 'EPSON T664 Cyan', 'Printer Ink, Ribbon, and Cartridges', 2, 'bottles', 1, '2026-04-22 09:33:11', NULL, NULL),
(81, 1, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:36:49', NULL, NULL),
(82, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:36:49', NULL, NULL),
(83, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 2, 'bottles', 1, '2026-04-22 09:36:49', NULL, NULL),
(84, 1, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 2, 'boxes', 1, '2026-04-22 09:36:49', NULL, NULL),
(85, 1, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:36:49', NULL, NULL),
(86, 4, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:40:37', NULL, NULL),
(87, 4, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:40:37', NULL, NULL),
(88, 4, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 09:40:37', NULL, NULL),
(89, 4, 29, 1, 'Metal/Plastic Fastener', 'Consumable Office Items', 1, 'boxes', 1, '2026-04-22 09:40:37', NULL, NULL),
(90, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 3, 'bottles', 1, '2026-04-22 11:07:16', NULL, NULL),
(91, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 11:07:16', NULL, NULL),
(92, 1, 24, 1, 'Long Folder', 'Consumable Office Items', 3, 'pcs', 1, '2026-04-22 11:07:16', NULL, NULL),
(93, 1, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 11:07:16', NULL, NULL),
(94, 1, 25, 1, 'Short Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 11:07:16', NULL, NULL),
(95, 1, 9, 1, 'Rewritable DVD-RW', 'Discs, Cassettes, and Flashdrives', 2, 'spindle', 1, '2026-04-22 11:07:16', NULL, NULL),
(96, 1, 12, 1, 'EPSON T664 Magenta', 'Printer Ink, Ribbon, and Cartridges', 2, 'bottles', 1, '2026-04-22 11:07:16', NULL, NULL),
(97, 2, 26, 1, '9V Battery', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:05:18', NULL, NULL),
(98, 2, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:05:18', NULL, NULL),
(99, 2, 24, 1, 'Long Folder', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:05:18', NULL, NULL),
(100, 2, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 2, 'bottles', 1, '2026-04-22 13:05:18', NULL, NULL),
(101, 2, 28, 1, 'Pencil Eraser', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:05:18', NULL, NULL),
(102, 1, 26, 1, '9V Battery', 'Consumable Office Items', 4, 'pcs', 1, '2026-04-22 13:15:03', NULL, NULL),
(103, 1, 24, 1, 'Long Folder', 'Consumable Office Items', 3, 'pcs', 1, '2026-04-22 13:15:03', NULL, NULL),
(104, 1, 27, 1, 'Correction Tape', 'Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:15:03', NULL, NULL),
(105, 1, 30, 1, 'All-purpose Glue', 'Consumable Office Items', 3, 'bottles', 1, '2026-04-22 13:15:03', NULL, NULL),
(106, 1, 9, 1, 'Rewritable DVD-RW', 'Discs, Cassettes, and Flashdrives', 2, 'spindle', 1, '2026-04-22 13:15:03', NULL, NULL),
(107, 1, 10, 1, 'EPSON T664 Black', 'Printer Ink, Ribbon, and Cartridges', 2, 'bottles', 1, '2026-04-22 13:15:03', NULL, NULL),
(108, 1, 9, 1, 'Rewritable DVD-RW', 'Discs, Cassettes, and Flashdrives', 2, 'spindle', 1, '2026-04-22 13:45:50', NULL, NULL),
(109, 1, 4, 1, 'Liquid Gel Black Pen', 'Writing Instruments', 2, 'pcs', 1, '2026-04-22 13:45:50', NULL, NULL),
(110, 1, 19, 1, 'Ruler', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-22 13:45:50', NULL, NULL),
(111, 1, 7, 1, '1\" Transparent Tape', 'Tapes and Clips', 2, 'rolls', 1, '2026-04-22 13:45:50', NULL, NULL),
(112, 1, 6, 1, 'Pencil', 'Writing Instruments', 2, 'pcs', 1, '2026-04-22 13:45:50', NULL, NULL),
(113, 1, 19, 1, 'Ruler', 'Non-Consumable Office Items', 2, 'pcs', 1, '2026-04-22 14:04:13', NULL, NULL),
(114, 2, 16, 1, 'Tabletop Paper Cutter', 'Non-Consumable Office Items', 1, 'pcs', 1, '2026-04-22 14:05:18', NULL, NULL);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `supply_issuance`
--
ALTER TABLE `supply_issuance`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_issuance_employee` (`employeeInternalID`),
  ADD KEY `fk_issuance_supply` (`supplyInternalID`),
  ADD KEY `fk_issuance_user` (`issuedByUserInternalID`),
  ADD KEY `fk_issuance_department` (`departmentID`),
  ADD KEY `idx_transaction` (`transactionID`),
  ADD KEY `idx_date` (`issuanceDate`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `supply_issuance`
--
ALTER TABLE `supply_issuance`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=115;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `supply_issuance`
--
ALTER TABLE `supply_issuance`
  ADD CONSTRAINT `fk_issuance_department` FOREIGN KEY (`departmentID`) REFERENCES `departments` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issuance_employee` FOREIGN KEY (`employeeInternalID`) REFERENCES `employeemanagement` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issuance_supply` FOREIGN KEY (`supplyInternalID`) REFERENCES `supplies` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issuance_user` FOREIGN KEY (`issuedByUserInternalID`) REFERENCES `users` (`id`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
