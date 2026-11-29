import React from 'react';
import {cn} from '@/src/lib/utils';

export interface TableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

interface TableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  keyExtractor: (row: T) => string | number;
  className?: string;
}

export function Table<T>({data, columns, keyExtractor, className}: TableProps<T>) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#F8F9FB] border-b border-slate-100 text-[12px] font-medium text-slate-500">
            {columns.map((col, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === columns.length - 1;
              return (
                <th
                  key={col.key}
                  className={cn(
                    'py-3 whitespace-nowrap',
                    isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                    col.align === 'right' ? 'text-right' : 'text-left',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-[13px]">
          {data.map((row) => (
            <tr key={keyExtractor(row)} className="hover:bg-slate-50/70 transition-colors">
              {columns.map((col, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === columns.length - 1;
                return (
                  <td
                    key={col.key}
                    className={cn(
                      'py-3',
                      isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                      col.align === 'right' ? 'text-right' : 'text-left',
                      col.cellClassName,
                    )}
                  >
                    {col.render(row)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
