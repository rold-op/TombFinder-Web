import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

export interface CustomDropdownProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: DropdownOption<T>[];
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
  searchable?: boolean;
}

export function CustomDropdown<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  className = '',
  menuClassName = '',
  fullWidth = false,
  disabled = false,
  size = 'md',
  ariaLabel,
  searchable
}: CustomDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-enable search filter if options count is 8 or more, or explicitly requested
  const isSearchEnabled = searchable !== undefined ? searchable : options.length >= 8;

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when menu opens
  useEffect(() => {
    if (isOpen && isSearchEnabled) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, isSearchEnabled]);

  const selectedOption = options.find(o => o.value === value);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, searchQuery]);

  // Height and padding sizing
  const sizeClasses = {
    sm: 'h-8 text-xs pl-3 pr-7 rounded-lg',
    md: 'h-9 text-xs pl-3.5 pr-8 rounded-xl',
    lg: 'h-10 text-xs pl-3.5 pr-9 rounded-xl'
  }[size];

  return (
    <div
      ref={dropdownRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'} select-none`}
    >
      {/* Trigger Button */}
      <button
        type="button"
        aria-label={ariaLabel || selectedOption?.label || placeholder}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setIsOpen(prev => !prev);
            setSearchQuery('');
          }
        }}
        className={`${fullWidth ? 'w-full' : 'min-w-[130px]'} ${sizeClasses} relative border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-medium flex items-center justify-between text-left focus:outline-none focus:ring-2 focus:ring-[#2563eb] cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs ${className}`}
        style={fullWidth ? { width: '100%' } : { minWidth: '130px' }}
      >
        <span className="flex items-center gap-1.5 pr-2 whitespace-nowrap overflow-hidden">
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="whitespace-nowrap">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 pointer-events-none transition-transform duration-200 absolute right-2.5 top-1/2 -translate-y-1/2 ${
            isOpen ? 'rotate-180 text-[#2563eb] dark:text-[#60a5fa]' : 'text-[#647892] dark:text-[#8b9bb4]'
          }`}
        />
      </button>

      {/* Floating Dropdown Menu (Guaranteed never to shrink or truncate) */}
      {isOpen && (
        <div
          role="listbox"
          className={`absolute left-0 top-[calc(100%+4px)] z-50 rounded-2xl bg-white/95 dark:bg-[#151c28]/95 border border-[#cbd8ea] dark:border-[#2a364a] shadow-xl shadow-slate-900/10 dark:shadow-2xl dark:shadow-black/80 p-1.5 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 ${menuClassName}`}
          style={{
            minWidth: fullWidth ? '100%' : '190px',
            width: fullWidth ? '100%' : 'max-content',
            maxWidth: 'calc(100vw - 32px)'
          }}
        >
          {/* Search Box if list is long or search enabled */}
          {isSearchEnabled && (
            <div className="p-1 mb-1 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 absolute left-2.5 text-slate-400 dark:text-slate-500 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#f5f8fc] dark:bg-[#101520] border border-[#c3d3e8] dark:border-[#2a3447] text-xs text-[#132030] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#2563eb]"
                  onClick={e => e.stopPropagation()}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scrollable Options List */}
          <div className="max-h-56 overflow-y-auto custom-scroll space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-400 dark:text-slate-500 text-center">
                {searchQuery ? 'No matching results found' : 'No options available'}
              </div>
            ) : (
              filteredOptions.map(option => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value);
                      setIsOpen(false);
                      setSearchQuery('');
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer select-none whitespace-nowrap ${
                      isSelected
                        ? 'bg-blue-500/10 dark:bg-blue-500/20 text-[#2563eb] dark:text-[#60a5fa] font-semibold'
                        : 'text-[#1e2d40] dark:text-[#e2e8f0] hover:bg-[#f1f6fd] dark:hover:bg-[#1e2838]'
                    }`}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      {option.icon && <span className="shrink-0">{option.icon}</span>}
                      <span className="whitespace-nowrap">{option.label}</span>
                    </span>

                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5] text-[#2563eb] dark:text-[#60a5fa] ml-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
