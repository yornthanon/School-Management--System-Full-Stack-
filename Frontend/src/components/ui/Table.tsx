import React from 'react';
import {cn} from '@/src/lib/utils';

export interface TableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right' | 'center';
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
    <div className={cn('overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-card', className)}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {columns.map((col, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === columns.length - 1;
              return (
                <th
                  key={col.key}
                  className={cn(
                    'py-3.5 whitespace-nowrap',
                    isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100/90 text-[13px]">
          {data.map((row) => (
            <tr
              key={keyExtractor(row)}
              className="hover:bg-slate-50/80 transition-colors duration-150 group"
            >
              {columns.map((col, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === columns.length - 1;
                return (
                  <td
                    key={col.key}
                    className={cn(
                      'py-3.5 text-slate-700',
                      isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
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
