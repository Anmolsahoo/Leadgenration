import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectDropdownOption {
  value: string;
  label: string;
  badge?: string | undefined;
  subtitle?: string | undefined;
  icon?: React.ReactNode | undefined;
}

export interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectDropdownOption[];
  placeholder?: string | undefined;
  className?: string | undefined;
  buttonClassName?: string | undefined;
  menuClassName?: string | undefined;
  icon?: React.ReactNode | undefined;
  align?: 'left' | 'right' | undefined;
  size?: 'sm' | 'default' | undefined;
  disabled?: boolean | undefined;
  labelPrefix?: string | undefined;
}

export function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  className,
  buttonClassName,
  menuClassName,
  icon,
  align,
  size = 'sm',
  disabled = false,
  labelPrefix,
}: SelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [effectiveAlign, setEffectiveAlign] = useState<'left' | 'right'>(align ?? 'left');

  const updateAlignment = () => {
    if (align) {
      setEffectiveAlign(align);
      return;
    }
    if (dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const spaceOnRight = window.innerWidth - rect.left;
      // If there's less than 320px on the right and ample space on left, anchor to right
      if (spaceOnRight < 320 && rect.right > 240) {
        setEffectiveAlign('right');
      } else {
        setEffectiveAlign('left');
      }
    }
  };

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      updateAlignment();
    }
    setIsOpen((prev) => !prev);
  };

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      updateAlignment();
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, align]);

  const sizeClasses =
    size === 'sm' ? 'h-9 px-2.5 text-xs gap-1.5 rounded-xl' : 'h-10 px-3.5 text-sm gap-2 rounded-xl';

  return (
    <div className={cn('relative inline-block text-left', className)} ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={cn(
          'flex items-center justify-between font-medium border border-white/10 bg-slate-900/80 text-white shadow-sm backdrop-blur-md transition-all duration-150 hover:border-white/25 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/50',
          sizeClasses,
          isOpen && 'border-sky-500/50 ring-2 ring-sky-500/20 bg-slate-800',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
          buttonClassName,
        )}
      >
        <div className="flex items-center gap-1.5 truncate">
          {icon && <span className="text-slate-400 shrink-0">{icon}</span>}
          {labelPrefix && <span className="text-slate-400 shrink-0">{labelPrefix}</span>}
          <span className="truncate text-slate-100 font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="ml-1 rounded bg-sky-500/15 border border-sky-400/20 px-1.5 py-0.2 text-[10px] font-semibold text-sky-300">
              {selectedOption.badge}
            </span>
          )}
        </div>
        <ChevronDown
          className={cn(
            'ml-2 h-3.5 w-3.5 text-slate-400 transition-transform duration-200 shrink-0',
            isOpen && 'rotate-180 text-sky-400',
          )}
        />
      </button>

      {isOpen && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 w-max min-w-[180px] max-w-[calc(100vw-2.5rem)] sm:max-w-[320px] max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95',
            effectiveAlign === 'right' ? 'right-0' : 'left-0',
            menuClassName,
          )}
        >
          <div className="space-y-0.5" role="listbox">
            {options.map((option) => {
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
                  }}
                  className={cn(
                    'group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors duration-100',
                    isSelected
                      ? 'bg-sky-500/20 text-sky-200 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    {option.icon && (
                      <span
                        className={cn(
                          'shrink-0',
                          isSelected ? 'text-sky-300' : 'text-slate-400 group-hover:text-slate-200',
                        )}
                      >
                        {option.icon}
                      </span>
                    )}
                    <div className="min-w-0 truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate">{option.label}</span>
                        {option.badge && (
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0',
                              isSelected
                                ? 'bg-sky-500/30 text-sky-200'
                                : 'bg-white/10 text-slate-400 group-hover:text-slate-300',
                            )}
                          >
                            {option.badge}
                          </span>
                        )}
                      </div>
                      {option.subtitle && (
                        <p className="text-[10px] text-slate-400 font-normal truncate mt-0.5">
                          {option.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {isSelected && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0 ml-1.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
