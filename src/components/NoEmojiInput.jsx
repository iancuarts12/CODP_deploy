import React from 'react';
import { handleInputWithoutEmoji } from '../utils/validation';

/**
 * Input component that automatically blocks emoji input
 * Drop-in replacement for standard input elements
 */
const NoEmojiInput = ({ 
  value, 
  onChange, 
  onEmojiBlocked,
  className = '',
  ...props 
}) => {
  const handleChange = (e) => {
    handleInputWithoutEmoji(e, (cleanedValue) => {
      // Create a synthetic event with cleaned value
      const syntheticEvent = {
        ...e,
        target: {
          ...e.target,
          value: cleanedValue
        }
      };
      onChange(syntheticEvent);
    }, onEmojiBlocked);
  };

  const handlePaste = (e) => {
    const pastedText = e.clipboardData.getData('text');
    const emojiRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]/gu;
    
    if (emojiRegex.test(pastedText)) {
      e.preventDefault();
      const cleanedText = pastedText.replace(emojiRegex, '');
      
      // Insert cleaned text at cursor position
      const input = e.target;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const currentValue = value || '';
      const newValue = currentValue.substring(0, start) + cleanedText + currentValue.substring(end);
      
      const syntheticEvent = {
        target: {
          value: newValue
        }
      };
      onChange(syntheticEvent);
      
      if (onEmojiBlocked) {
        onEmojiBlocked('Emojis are not allowed');
      }
    }
  };

  return (
    <input
      {...props}
      value={value}
      onChange={handleChange}
      onPaste={handlePaste}
      className={className}
    />
  );
};

export default NoEmojiInput;
