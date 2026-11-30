import React from 'react';
import {GraduationCap} from 'lucide-react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';

export function DashboardPage() {
  const {t} = useLanguage();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-4 shadow-xs">
        <GraduationCap className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-slate-800">
        {t.nav.admin.dashboard}
      </h2>
      <p className="text-sm text-slate-500 max-w-md mt-1.5">
        ផ្ទាំងទទេសម្រាប់តេស្ត និងពិនិត្យមើល Sidebar រចនាបថ PreSkool។
      </p>
    </div>
  );
}
