'use client'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const fmt = (mins: number) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function SleepConsistencyChart({ data }: { data: { label: string; bed: number | null; wake: number | null }[] }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -6 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} />
          <YAxis stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={fmt} domain={['dataMin - 30', 'dataMax + 30']} width={48} />
          <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="bed" name="Bedtime" stroke="var(--info)" strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
          <Line type="monotone" dataKey="wake" name="Wake-up" stroke="var(--primary)" strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
