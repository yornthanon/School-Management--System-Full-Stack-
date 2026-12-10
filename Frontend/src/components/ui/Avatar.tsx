import {useState} from 'react';
import {getInitials} from '@/src/lib/avatars';
import {cn} from '@/src/lib/utils';

interface AvatarProps {
  name?: string;
  indexOrRole?: number | string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Avatar({name, indexOrRole, size = 'sm', className}: AvatarProps) {
  const sizeClass =
    size === 'lg' ? 'w-12 h-12 text-sm' : size === 'md' ? 'w-9 h-9 text-xs' : 'w-7 h-7 text-[11px]';

  return (
    <div
      aria-label={name || 'User Avatar'}
      className={cn(
        'rounded-full bg-[#EEF1FF] text-[#4F5DF5] font-semibold flex items-center justify-center shrink-0 select-none',
        sizeClass,
        className,
      )}
    >
      {getInitials(name)}
    </div>
  );
}
