'use client'
import * as React from 'react'
import { Switch as S } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Switch({ className, ...props }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root className={cn('relative h-6 w-11 shrink-0 rounded-full bg-card-2 border border-border transition-colors data-[state=checked]:bg-primary disabled:opacity-50', className)} {...props}>
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.3rem]" />
    </S.Root>
  )
}
