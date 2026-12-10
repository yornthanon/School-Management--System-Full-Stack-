import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn} from '@/src/lib/utils';

const LANG_OPTIONS = [
  {value: 'en' as const, label: 'ENG', title: 'English', flag: '🇬🇧'},
];

interface LanguageSwitcherProps {
  className?: string;
  variant?: 'header' | 'login';
}

export function LanguageSwitcher({className = '', variant = 'header'}: LanguageSwitcherProps) {
  const {language, setLanguage} = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-xl border border-slate-200/90 bg-slate-100/80 p-0.5',
        variant === 'login' ? 'p-1' : '',
        className,
      )}
    >
      {LANG_OPTIONS.map((opt) => {
        const active = language === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-pressed={active}
            onClick={() => setLanguage(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap',
              variant === 'login' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1 text-[11px]',
              active
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <span aria-hidden="true">{opt.flag}</span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
