import React from 'react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';

const LANG_OPTIONS = [
  {value: 'km', label: 'Kh', flag: '🇰🇭'},
  {value: 'en', label: 'Eng', flag: '🇬🇧'},
];

interface LanguageSwitcherProps {
  className?: string;
  variant?: 'header' | 'login';
}

export function LanguageSwitcher({className = '', variant = 'header'}: LanguageSwitcherProps) {
  const {language, setLanguage} = useLanguage();

  if (variant === 'login') {
    return (
      <div className={`relative inline-block bg-slate-100 border border-slate-200/80 rounded-xl p-1 text-base font-semibold ${className}`}>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as 'km' | 'en')}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-indigo-600 font-bold shadow-md cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {LANG_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              <span className="text-xl">{opt.flag}</span> {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className={`relative inline-block rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-sm font-semibold ${className}`}>
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as 'km' | 'en')}
        className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-white text-indigo-600 font-bold shadow-md cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {LANG_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            <span className="text-lg">{opt.flag}</span> {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
