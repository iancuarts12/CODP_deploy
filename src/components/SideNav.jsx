import React, { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { TbLayoutDashboardFilled, TbStack2Filled } from "react-icons/tb";
import { IoDocuments } from "react-icons/io5";
import { BiSolidReport } from "react-icons/bi";
import { MdManageAccounts, MdInventory } from "react-icons/md";
import { BsFillPersonVcardFill } from "react-icons/bs";
import { LuLogs } from "react-icons/lu";
import { IoClose } from "react-icons/io5";
import { HiOfficeBuilding } from "react-icons/hi";
import PageLoader from "./PageLoader";

export default function SideNav({ isOpen, onClose }) {
  const userRole = localStorage.getItem("userRole");
  const isAdmin = userRole === "admin" || userRole === "superadmin";
  const isSuperAdmin = userRole === "superadmin";
  const navigate = useNavigate();
  const location = useLocation();
  const [navigating, setNavigating] = useState(false);

  // Clear loader whenever the route actually changes
  useEffect(() => {
    setNavigating(false);
  }, [location.pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const getNavItems = () => {
    switch (userRole) {
      case "documentViewer":
        return [
          { path: "/documents", icon: IoDocuments, label: "Documents" },
          { path: "/reports", icon: BiSolidReport, label: "Reports" },
        ];
      case "documentManager":
        return [
          { path: "/dashboard", icon: TbLayoutDashboardFilled, label: "Dashboard" },
          { path: "/documents", icon: IoDocuments, label: "Documents" },
          { path: "/reports", icon: BiSolidReport, label: "Reports" },
        ];
      case "propertyViewer":
        return [
          { path: "/properties", icon: TbStack2Filled, label: "Properties" },
          { path: "/supplies", icon: MdInventory, label: "Supplies" },
          { path: "/reports", icon: BiSolidReport, label: "Reports" },
        ];
      case "propertyCustodian":
        return [
          { path: "/dashboard", icon: TbLayoutDashboardFilled, label: "Dashboard" },
          { path: "/properties", icon: TbStack2Filled, label: "Properties" },
          { path: "/supplies", icon: MdInventory, label: "Supplies" },
          { path: "/reports", icon: BiSolidReport, label: "Reports" },
        ];
      case "superadmin":
      case "admin":
      default:
        return [
          { path: "/dashboard", icon: TbLayoutDashboardFilled, label: "Dashboard" },
          { path: "/documents", icon: IoDocuments, label: "Documents" },
          { path: "/properties", icon: TbStack2Filled, label: "Properties" },
          { path: "/supplies", icon: MdInventory, label: "Supplies" },
          { path: "/reports", icon: BiSolidReport, label: "Reports" },
        ];
    }
  };

  const navItems = getNavItems();

  const adminNavItems = [
    { path: "/accounts", icon: MdManageAccounts, label: "Accounts" },
    { path: "/employees", icon: BsFillPersonVcardFill, label: "Employees" },
    { path: "/logs", icon: LuLogs, label: "Logs" },
  ];

  const superAdminNavItems = [
    { path: "/departments", icon: HiOfficeBuilding, label: "Departments" },
  ];

  const handleNavClick = (e, path) => {
    // Don't show loader if already on this page
    if (location.pathname === path) return;
    e.preventDefault();
    if (window.innerWidth < 1024) onClose();
    setNavigating(true);
    navigate(path);
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-all duration-200 text-sm ${
      isActive
        ? "bg-mainSecondary text-white font-semibold"
        : "hover:bg-white/10 hover:text-white"
    }`;

  const renderNavItem = (item) => (
    <li key={item.path}>
      <NavLink
        to={item.path}
        onClick={(e) => handleNavClick(e, item.path)}
        className={navLinkClass}
      >
        <item.icon className="text-lg shrink-0" />
        <span>{item.label}</span>
      </NavLink>
    </li>
  );

  return (
    <>
      {/* Navigation loading overlay */}
      {navigating && <PageLoader />}

      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-screen w-64 shrink-0 flex flex-col
          bg-main text-white z-50
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Mobile close button row */}
        <div className="lg:hidden flex justify-end px-4 pt-4 pb-1 shrink-0">
          <button
            onClick={onClose}
            className="text-white hover:bg-white/10 rounded-lg p-2 transition"
            aria-label="Close menu"
          >
            <IoClose className="text-2xl" />
          </button>
        </div>

        {/* Logo */}
        <div className="px-6 py-4 shrink-0">
          <div className="flex items-center justify-center">
            <img
              src="./src/assets/images/codp-logo.svg"
              alt="EDPS Logo"
              className="w-44 h-auto brightness-0 invert"
            />
          </div>
        </div>

        {/* Scrollable nav area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {/* Main nav */}
          <nav className="py-3">
            <div className="px-6 py-1.5">
              <p className="border-b border-[#2A4266] pb-1.5 tracking-widest text-xs">
                MAIN NAVIGATION
              </p>
            </div>
            <ul className="space-y-1 px-3 mt-1">
              {navItems.map(renderNavItem)}
            </ul>
          </nav>

          {/* Admin nav */}
          {isAdmin && (
            <nav className="py-3">
              <div className="px-6 py-1.5">
                <p className="border-b border-[#2A4266] pb-1.5 tracking-widest text-xs">
                  ADMIN
                </p>
              </div>
              <ul className="space-y-1 px-3 mt-1">
                {adminNavItems.map(renderNavItem)}
              </ul>
            </nav>
          )}

          {/* Super admin nav */}
          {isSuperAdmin && (
            <nav className="py-3">
              <div className="px-6 py-1.5">
                <p className="border-b border-[#2A4266] pb-1.5 tracking-widest text-xs">
                  SUPER ADMIN
                </p>
              </div>
              <ul className="space-y-1 px-3 mt-1">
                {superAdminNavItems.map(renderNavItem)}
              </ul>
            </nav>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 shrink-0 border-t border-[#2A4266]">
          <p className="text-xs text-white/70">© 2026 CODPS</p>
          <p className="text-xs text-white/70">
            Developed by:{" "}
            <NavLink
              to="/developers"
              onClick={(e) => handleNavClick(e, "/developers")}
              className="underline hover:text-white transition"
            >
              OJP
            </NavLink>
          </p>
        </div>
      </aside>
    </>
  );
}

