import { toast } from '../components/ui/toast';

/**
 * Copies text to the clipboard with browser compatibility fallbacks and automatic toast notifications.
 * @param text The string to copy.
 * @param label Human-readable description (e.g., 'Phone Number', 'Email Address', 'Address').
 * @returns Promise<boolean> True if successfully copied.
 */
export async function copyToClipboard(
  text: string | null | undefined,
  label: string = 'Text',
): Promise<boolean> {
  if (!text || !text.trim()) {
    toast.error('Nothing to Copy', `No ${label.toLowerCase()} is available to copy.`);
    return false;
  }

  const cleanText = text.trim();
  const preview = cleanText.length > 40 ? `${cleanText.slice(0, 37)}...` : cleanText;

  // 1. Try modern navigator.clipboard API
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(cleanText);
      toast.success(`${label} Copied`, `Copied "${preview}" to clipboard.`);
      return true;
    } catch {
      // Fall through to fallback
    }
  }

  // 2. Fallback for older browsers or insecure contexts
  try {
    const textArea = document.createElement('textarea');
    textArea.value = cleanText;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);

    if (successful) {
      toast.success(`${label} Copied`, `Copied "${preview}" to clipboard.`);
      return true;
    }
    throw new Error('execCommand returned false');
  } catch {
    toast.error('Copy Failed', `Failed to copy ${label.toLowerCase()} to clipboard.`);
    return false;
  }
}
