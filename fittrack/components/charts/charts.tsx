'use client'
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

export type Point = { label: string; [k: string]: string | number | null }

const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const
const tooltipStyle = {
  contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--foreground)' },
  labelStyle: { color: 'var(--muted)' },
  cursor: { fill: 'color-mix(in oklab, var(--foreground) 6%, transparent)' },
}

export interface Series { key: string; name: string; color?: string; unit?: string }

/** Simple bar chart. `target` draws a dashed goal line. */
export function BarSeries({ data, series, target, height = 220, stacked, yDomain }: {
  data: Point[]; series: Series[]; target?: number; height?: number; stacked?: boolean; yDomain?: [number | 'auto', number | 'auto']
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
          <YAxis {...axis} domain={yDomain} allowDecimals={false} width={44} />
          <Tooltip {...tooltipStyle} formatter={(v, n) => [`${v}${series.find((s) => s.name === n)?.unit ?? ''}`, n]} />
          {target !== undefined && <ReferenceLine y={target} stroke="var(--primary)" strokeDasharray="4 4" />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color ?? 'var(--primary)'} radius={stacked ? 0 : [6, 6, 0, 0]} maxBarSize={32} stackId={stacked ? 'a' : undefined} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function LineSeries({ data, series, height = 220, target, yDomain = ['auto', 'auto'] }: {
  data: Point[]; series: Series[]; height?: number; target?: number; yDomain?: [number | 'auto' | 'dataMin' | 'dataMax', number | 'auto' | 'dataMin' | 'dataMax']
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={12} />
          <YAxis {...axis} domain={yDomain} width={44} />
          <Tooltip {...tooltipStyle} cursor={{ stroke: 'var(--border)' }} formatter={(v, n) => [`${v}${series.find((s) => s.name === n)?.unit ?? ''}`, n]} />
          {target !== undefined && <ReferenceLine y={target} stroke="var(--primary)" strokeDasharray="4 4" />}
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color ?? 'var(--primary)'} strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
