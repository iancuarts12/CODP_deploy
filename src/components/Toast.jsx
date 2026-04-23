import React, { useEffect, useRef } from 'react';
import { IoCheckmarkCircle, IoClose, IoAlertCircle } from 'react-icons/io5';

export default function Toast({ message, isVisible, onClose, duration = 3000, type = 'success' }) {
  const progressBarRef = useRef(null);
  const startTimeRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!isVisible) {
      // Reset progress bar width
      if (progressBarRef.current) {
        progressBarRef.current.style.width = '100%';
      }
      return;
    }

    // Only start new timer if this is a fresh show (not a parent re-render)
    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now();
      const endTime = startTimeRef.current + duration;

      const updateProgress = () => {
        if (!progressBarRef.current) return;
        
        const now = Date.now();
        const remaining = Math.max(0, endTime - now);
        const newProgress = (remaining / duration) * 100;
        
        progressBarRef.current.style.width = `${newProgress}%`;

        if (now < endTime && isVisible) {
          rafRef.current = requestAnimationFrame(updateProgress);
        }
      };

      rafRef.current = requestAnimationFrame(updateProgress);

      const timer = setTimeout(() => {
        onClose();
      }, duration);

      return () => {
        clearTimeout(timer);
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
        }
      };
    }
  }, [isVisible]); // Only depend on isVisible, not message or duration changes

  // Reset startTime when toast is hidden
  useEffect(() => {
    if (!isVisible) {
      startTimeRef.current = null;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    }
  }, [isVisible]);

  if (!isVisible) return null;

  const isError = type === 'error' || 
                  message.toLowerCase().includes('error:') || 
                  message.toLowerCase().includes('cannot') || 
                  message.toLowerCase().includes('failed') ||
                  message.toLowerCase().includes('was deactivated from') ||
                  message.toLowerCase().includes('can only be') ||
                  message.toLowerCase().includes('please activate') ||
                  message.toLowerCase().includes('is currently deactivated');
  const icon = isError ? <IoAlertCircle className="text-red text-3xl sm:text-4xl shrink-0 mt-1" /> : <IoCheckmarkCircle className="text-green text-3xl sm:text-4xl shrink-0 mt-1" />;
  const title = isError ? 'Error' : 'Success';
  const progressBarColor = isError ? 'bg-red' : 'bg-red';

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 animate-in slide-in-from-right-4 duration-300">
      <div className="bg-white rounded-lg shadow-2xl sm:min-w-96 max-w-md sm:max-w-xl overflow-hidden">
        {/* Progress bar */}
        <div className="h-2 bg-gray-200 w-full">
          <div 
            ref={progressBarRef}
            className={`h-full ${progressBarColor}`}
            style={{ width: '100%' }}
          />
        </div>
        
        <div className="p-5 sm:p-6 flex items-start gap-4 sm:gap-5">
          {icon}
          <div className="flex-1 min-w-0">
            <p className="text-base sm:text-lg font-semibold text-gray-900">{title}</p>
            <p className="text-base sm:text-lg text-gray-600 mt-2 break-words">{message}</p>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition cursor-pointer shrink-0"
          >
            <IoClose size={24} className="sm:w-7 sm:h-7" />
          </button>
        </div>
      </div>
    </div>
  );
}
