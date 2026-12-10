import {Sun} from 'lucide-react';
import {useTheme} from '@/src/lib/theme';

export function ThemeToggle() {
  const {theme} = useTheme();

  return (
    <button
      type="button"
      aria-label="Light mode"
      title="Light mode"
      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0"
    >
      <Sun className="w-4 h-4" />
    </button>
  );
}
