import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTranslation } from 'react-i18next'
import type { SpeedPoint, TypingEvent } from '@/lib/resultsUtils'

interface Props {
  curve: SpeedPoint[]
  events: TypingEvent[]
  personalBest: number | null
  height: number
}

const AXIS_STEP = 20

export function SpeedChart({ curve, events, personalBest, height }: Props) {
  const { t } = useTranslation()
  const highest = Math.max(...curve.map((p) => p.wpm), personalBest ?? 0, AXIS_STEP * 2)
  const top = Math.ceil(highest / (AXIS_STEP * 2)) * AXIS_STEP * 2

  const renderTooltip = ({ active, label }: { active?: boolean; label?: string | number }) => {
    if (!active || label === undefined) return null
    const second = Number(label)
    const word = events.filter((e) => e.elapsed <= second).at(-1)
    return (
      <div className="rounded-md border border-border bg-popover px-3 py-2 font-plex text-sm text-popover-foreground shadow-md">
        <span className="font-medium">{curve[second]?.wpm ?? 0} WPM</span>
        <span className="ml-2 text-muted-foreground">{second}s{word ? ` · ${word.display}` : ''}</span>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={curve} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} hide />
        <YAxis
          domain={[0, top]}
          ticks={[0, top / 2, top]}
          width={40}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 13, fill: 'hsl(var(--muted-foreground))' }}
        />
        <Tooltip content={renderTooltip} cursor={{ stroke: 'hsl(var(--muted-foreground))' }} />
        <Area
          type="linear"
          dataKey="wpm"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          fill="hsl(var(--primary))"
          fillOpacity={0.12}
          activeDot={{ r: 5, stroke: 'hsl(var(--background))', strokeWidth: 2 }}
          isAnimationActive={false}
        />
        {personalBest !== null && (
          <ReferenceLine
            y={personalBest}
            stroke="hsl(var(--muted-foreground))"
            strokeDasharray="6 6"
            label={{
              value: `${t('typing.personalBest')} ${personalBest}`,
              position: 'insideTopRight',
              fontSize: 13,
              fill: 'hsl(var(--foreground))',
            }}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  )
}
