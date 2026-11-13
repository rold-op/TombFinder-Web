/**
 * Auto-capitalization utility for text fields in TombFinder Web.
 * Automatically forces text fields and textareas to start with a capital letter,
 * while respecting cursor position and React controlled state tracking.
 * Excludes email, password, number, and date fields.
 */

const EXCLUDED_TYPES = new Set([
  'email',
  'password',
  'number',
  'date',
  'datetime-local',
  'time',
  'month',
  'week',
  'file',
  'checkbox',
  'radio',
  'hidden',
  'range',
  'color'
]);

export function setupAutoCapitalize(): () => void {
  if (typeof document === 'undefined') return () => {};

  // 1. Ensure mobile virtual keyboards open with capital letter
  const handleFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    if (EXCLUDED_TYPES.has(target.type)) return;
    if (target.dataset.noCapitalize) return;

    if (!target.hasAttribute('autocapitalize')) {
      target.setAttribute('autocapitalize', 'sentences');
    }
  };

  // 2. Real-time enforcement: force first letter to be uppercase
  const handleInput = (e: Event) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    if (EXCLUDED_TYPES.has(target.type)) return;
    if (target.dataset.noCapitalize) return;

    const val = target.value;
    if (!val || val.length === 0) return;

    const firstChar = val.charAt(0);
    const upperFirst = firstChar.toLocaleUpperCase();

    // If first letter is lowercase, force it to capital letter
    if (firstChar !== upperFirst) {
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const newVal = upperFirst + val.slice(1);

      const proto = target instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;

      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) {
        setter.call(target, newVal);
      } else {
        target.value = newVal;
      }

      if (start !== null && end !== null) {
        target.setSelectionRange(start, end);
      }

      // Dispatch input event so React's synthetic onChange receives the capitalized value
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  document.addEventListener('focusin', handleFocusIn, true);
  document.addEventListener('input', handleInput, true);

  return () => {
    document.removeEventListener('focusin', handleFocusIn, true);
    document.removeEventListener('input', handleInput, true);
  };
}

