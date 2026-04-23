import React from 'react';
import { handleInputWithoutEmoji } from '../utils/validation';

/**
 * Textarea component that automatically blocks emoji input
 * Drop-in replacement for standard textarea elements
 */
const NoEmojiTextarea = ({ 
  value, 
  onChange, 
  onEmojiBlocked,
  className = '',
  ...props 
}) => {
  const handleChange = (e) => {
    handleInputWithoutEmoji(e, (cleanedValue) => {
      // Create a synthetic event with cleaned value
      const syntheticEvent = 