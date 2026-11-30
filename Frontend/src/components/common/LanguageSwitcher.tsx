import React from 'react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {Languages} from 'lucide-react';

interface LanguageSwitcherProps {
  className?: string;
  variant?: 'header' | 'login';
}

export function LanguageSwitcher({className = '', variant = 'header'}: LanguageSwitcherProps) {
  const {language, setLanguage} = useLanguage();

  if (variant === 'login') {
    return (
      <div className={`inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-medium ${className}`}>
        <button
          type="button"
          onClick={() => setLanguage('km')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
            language === 'km'
              ? 'bg-white text-indigo-600 font-semibold shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="text-sm">🇰🇭</span>
          <span>ភាសាខ្មែរ</span>
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
            language === 'en'
              ? 'bg-white text-indigo-600 font-semibold shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="text-sm">🇬🇧</span>
          <span>English</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium ${className}`}>
      <button
        type="button"
        onClick={() => setLanguage('km')}
        title="ប្តូរទៅភាសាខ្មែរ"
        className={`flex items-center gap-1 px-2 py-1 rounded-md transition-all ${
          language === 'km'
            ? 'bg-white text-indigo-600 font-semibold shadow-2xs'
            : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <span>🇰🇭</span>
        <span className="hidden sm:inline">ខ្មែរ</span>
      </button>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        title="Switch to English"
        className={`flex items-center gap-1 px-2 py-1 rounded-md transition-all ${
          language === 'en'
            ? 'bg-white text-indigo-600 font-semibold shadow-2xs'
            : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <span>🇬🇧</span>
        <span className="hidden sm:inline">EN</span>
      </button>
    </div>
  );
}
