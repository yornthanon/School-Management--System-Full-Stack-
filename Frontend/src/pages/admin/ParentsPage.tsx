import {useState} from 'react';
import {Users, Search} from 'lucide-react';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input} from '@/src/components/ui/Input';
import {Button} from '@/src/components/ui/Button';

export function ParentsPage() {
  const [search, setSearch] = useState('');
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-slate-500" />
          <h2 className="text-lg font-semibold text-slate-900">Parents</h2>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <Input
            placeholder="Search parents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <Button variant="secondary">Add Parent</Button>
      </div>
      <EmptyState
        icon={Users}
        title="No parents yet"
        description="Parent records appear here once students are enrolled with guardian information."
      />
    </div>
  );
}
