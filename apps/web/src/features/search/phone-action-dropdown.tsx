import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Phone, PhoneCall } from 'lucide-react';
import { toast } from '../../components/ui/toast';
import { copyToClipboard } from '../../lib/clipboard';
import { cn } from '../../lib/utils';

interface PhoneActionDropdownProps {
  phone?: string | null | undefined;
  businessName?: string | undefined;
  className?: string | undefined;
}

/**
 * Strips all non-dialable characters while preserving leading '+' for international format.
 */
export function formatTelNumber(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Prepares demo outreach message for WhatsApp.
 */
export function getWhatsAppDemoMessage(businessName?: string): string {
  const name = businessName?.trim();
  if (name) {
    return `Hi ${name}, I found your business on LeadSphere and would like to connect regarding your services.`;
  }
  return 'Hi, I found your business on LeadSphere and would like to connect regarding your services.';
}

/**
 * Builds standard WhatsApp click-to-chat URL: https://wa.me/<number>?text=<message>
 * WhatsApp requires purely digits with country code (no +, -, or spaces).
 */
export function formatWhatsAppUrl(phone: string, businessName?: string): string {
  let digits = phone.replace(/\D/g, '');

  // Strip leading zero if 11 digits (e.g. 09876543210 -> 9876543210)
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  // If 10 digits (standard Indian number without country code), default to India (+91)
  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  const message = getWhatsAppDemoMessage(businessName);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
    </svg>
  );
}

export function PhoneActionDropdown({ phone, businessName, className }: PhoneActionDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasPhone = Boolean(phone && phone.trim());

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleCopyPhone = () => {
    setIsOpen(false);
    if (phone) {
      void copyToClipboard(phone, 'Phone Number');
    }
  };

  const handleCall = () => {
    setIsOpen(false);
    if (phone) {
      toast.info('Opening Phone Dialer', `Calling ${phone}...`);
    }
  };

  const handleWhatsApp = () => {
    setIsOpen(false);
    if (phone) {
      toast.info('Opening WhatsApp', `Opening chat with ${businessName || phone}...`);
    }
  };

  return (
    <div className={cn('relative inline-block w-full', className)} ref={containerRef}>
      <button
        type="button"
        disabled={!hasPhone}
        onClick={() => hasPhone && setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={hasPhone ? 'Phone options' : 'No phone available'}
        className={cn(
          'inline-flex h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:pointer-events-none disabled:opacity-50',
          isOpen && 'border-sky-500/50 ring-2 ring-sky-500/20 bg-white/10',
        )}
      >
        <span className="flex items-center gap-2 truncate">
          <Phone className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="truncate">Phone Options</span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
            isOpen && 'rotate-180 text-white',
          )}
        />
      </button>

      {isOpen && hasPhone && phone && (
        <div
          role="menu"
          aria-label="Phone Actions Menu"
          className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[200px] max-w-[calc(100vw-32px)] rounded-xl border border-white/15 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95"
        >
          {/* Option 1: Copy Phone */}
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyPhone}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white focus:bg-white/10 focus:outline-none"
          >
            <Copy className="h-4 w-4 text-slate-400 shrink-0" />
            <span className="flex-1 text-left">Copy Phone</span>
            <span className="text-[10px] text-slate-400 font-mono truncate max-w-[90px]">
              {phone}
            </span>
          </button>

          {/* Option 2: Call (Mobile Dialer) */}
          <a
            role="menuitem"
            href={`tel:${formatTelNumber(phone)}`}
            onClick={handleCall}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-sky-500/15 hover:text-sky-300 focus:bg-sky-500/15 focus:text-sky-300 focus:outline-none"
          >
            <PhoneCall className="h-4 w-4 text-sky-400 shrink-0" />
            <span className="flex-1 text-left">Call</span>
            <span className="rounded bg-sky-500/15 border border-sky-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
              Dialer
            </span>
          </a>

          {/* Option 3: WhatsApp (with demo message) */}
          <a
            role="menuitem"
            href={formatWhatsAppUrl(phone, businessName)}
            target="_blank"
            rel="noreferrer"
            onClick={handleWhatsApp}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-emerald-500/15 hover:text-emerald-300 focus:bg-emerald-500/15 focus:text-emerald-300 focus:outline-none"
          >
            <WhatsAppIcon className="h-4 w-4 text-[#25D366] shrink-0" />
            <span className="flex-1 text-left">WhatsApp</span>
            <span className="rounded bg-emerald-500/15 border border-emerald-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
              Message
            </span>
          </a>
        </div>
      )}
    </div>
  );
}
