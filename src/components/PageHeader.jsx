import React from 'react';
import { HiMenu } from 'react-icons/hi';
import Profile from './Profile';
import DateTimeDisplay from './DateTimeDisplay';

export default function PageHeader({ title, onMenuToggle }) {
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';
  const userRole = localStorage.getItem('userRole');
  const showDepartment = userRole !== 'superadmin' && departmentName;

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden mb-4 flex items-center justify-between">
        <button
          onClick={onMenuToggle}
          className="text-main hover:bg-gray-200 rounded-lg p-2 transition"
          aria-label="Open menu"
        >
          <HiMenu className="text-3xl" />
        </button>
        <div className="flex flex-col items-center">
          {showDepartment && (
            <p className="text-xs text-gray-500 uppercase tracking-wider">
              {departmentName} ({departmentCode})
            </p>
          )}
          <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">{title}</p>
        </div>
        <Profile />
      </div>

      {/* Desktop Header Row */}
      <div className="hidden lg:flex flex-row justify-between items-center mb-6">
        <div className="w-64 shrink-0">
          <DateTimeDisplay />
        </div>
        <div className="flex flex-col items-center">
          {showDepartment && (
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
              {departmentName} ({departmentCode})
            </p>
          )}
          <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">{title}</p>
        </div>
        <div className="w-64 shrink-0 flex justify-end">
          <Profile />
        </div>
      </div>
    </>
  );
}
