'use client'

// ============================================================================
// ★ PERFORMANCE FEE SECTION (admin Dashboard) — the KGF performance fee engine
// surfaced for the admin, per "KGF Performance Fee maths and process":
//
//   • Fund-parameter chips: 15% rate, FY 2083/84 period (D = 365), FY 2084/85
//     next period (D = 366, leap), crystallization date 2027-07-16.
//   • LIVE crystallization projection at an editable closing NAV (workbook
//     check value: 10.00) — eligible investors, Σ rounded fee, cancelled
//     shares derived from the ROUNDED fees, NAV/share after (unchanged).
//     Workbook totals to reproduce: 53 of 85 eligible · Rs 3,201.81 · 320.18.
//   • AI & Algo Allocation = 10% × Net Asset (workbook Dashboard G71).
//   • Recent performance fees collected on exits + the recorded Step 4 exits
//     from the workbook's ACCOUNTS sheet.
//
// NAV HISTORY CARD — the 54 valuation points of the workbook's KGF Chart sheet
// (2026-01-05 Rs 9.14 → 2026-08-10 Rs 8.97) with the FY Opening NAV reference.
// ============================================================================

import { useMemo, useState } from 'react'
import { Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts'
import { Coins, Info, TrendingDown } from 'lucide-react'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { SectionCard, StatChip } from '@/components/kgf/shared'
import { useFundStore } from '@/lib/store'
import { computeFundMetrics, investorWatermark } from '@/lib/metrics'
import {
  KGF_CURRENT_PERIOD,
  KGF_NEXT_PERIOD,
  KGF_PERFORMANCE_FEE_RATE,
  calendarDaysInPeriod,
  projectCrystallization,
} from '@/lib/performance-fee'
import { KGF_NAV_HISTORY, latestNavPoint } from '@/lib/nav-history'
import { KGF_HISTORICAL_EXITS } from '@/lib/seeds'
import { kgfDate, pct, round2, rs } from '@/lib/format'

const NAV_CHART_CONFIG = {
  nav: { label: 'NAV/share', color: '#F97316' },
} satisfies ChartConfig

/** Compact line chart of the workbook's 54 NAV valuations. */
export function NavHistoryCard() {
  const data = useMemo(
    () => KGF_NAV_HISTORY.map((p) => ({ date: p.date, nav: p.nav })),
    []
  )
  const latest = latestNavPoint()

  return (
    <SectionCard
      title="NAV History — KGF Chart valuations"
      actions={
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {data.length} valuations · latest {rs(latest.nav)} ({kgfDate(latest.date)})
        </span>
      }
    >
      <ChartContainer config={NAV_CHART_CONFIG} className="h-[220px] w-full">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            tickFormatter={(v: string) => v.slice(5)}
            minTickGap={28}
          />
          <YAxis
            domain={['dataMin - 0.15', 'dataMax + 0.15']}
            tickLine={false}
            axisLine={false}
            width={44}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            tickFormatter={(v: number) => v.toFixed(2)}
          />
          <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
          <ReferenceLine
            y={8.86}
            stroke="#38BDF8"
            strokeDasharray="4 4"
            label={{ value: 'FY 83/84 open 8.86', position: 'insideBottomRight', fill: '#38BDF8', fontSize: 10 }}
          />
          <ReferenceLine x={KGF_CURRENT_PERIOD.start} stroke="#F97316" strokeDasharray="3 3" />
          <Line
            type="monotone"
            dataKey="nav"
            stroke="var(--color-nav)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
      <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        54 valuation points from the KGF Chart sheet — 2026-01-05 (Rs 9.14) through 2026-08-10
        (Rs 8.97). The orange dashed line marks the FY 2083/84 start (2026-07-17); the FY Opening
        NAV 8.86 anchors Fund ROI = (Latest NAV − 8.86) ÷ 8.86.
      </p>
    </SectionCard>
  )
}

/**
 * The performance-fee dashboard block: parameter chips + live crystallization
 * projection + AI & Algo Allocation + exit records. One import keeps the
 * Dashboard module change minimal.
 */
export function PerformanceFeeSection() {
  const investors = useFundStore((s) => s.investors)
  const txns = useFundStore((s) => s.txns)
  const trades = useFundStore((s) => s.trades)
  const ledger = useFundStore((s) => s.ledger)
  const settings = useFundStore((s) => s.settings)

  // Editable closing NAV — the workbook's check value is 10.00 (INVESTOR DATA M1).
  const [closingNavInput, setClosingNavInput] = useState('10.00')
  const closingNav = Math.max(Number(closingNavInput) || 0, 0)

  const dCurrent = calendarDaysInPeriod(KGF_CURRENT_PERIOD) ?? 365
  const dNext = calendarDaysInPeriod(KGF_NEXT_PERIOD) ?? 366

  const projection = useMemo(() => {
    if (closingNav <= 0) return null
    const registry = investors.map((i) => ({
      name: i.name,
      shares: i.shares,
      watermark: investorWatermark(txns, i.id, i.watermarkOverride),
    }))
    return projectCrystallization(registry, closingNav)
  }, [investors, txns, closingNav])

  // AI & Algo Allocation = 10% × Net Asset (the workbook's Dashboard G71).
  const fundNav = computeFundMetrics({ investors, txns, trades, ledger, settings }).fundNav
  const aiAlgo = round2(fundNav * 0.1)

  // Fees actually collected on exits (newest first) — live from the ledger.
  const perfFeeRows = ledger.filter((l) => l.category === 'Performance fee').slice(0, 3)

  return (
    <SectionCard
      title="Performance Fee — 15% of each investor's profit above their high-water mark"
      actions={
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Closing NAV</span>
          <input
            aria-label="Closing NAV for the crystallization projection"
            type="number"
            step="0.01"
            min="0"
            value={closingNavInput}
            onChange={(e) => setClosingNavInput(e.target.value)}
            className="h-7 w-24 rounded border border-white/15 bg-white/5 px-2 text-right text-xs tabular-nums text-white focus-visible:ring-[#F97316]"
          />
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatChip label="Fee Rate (r)" value={pct(KGF_PERFORMANCE_FEE_RATE * 100, 0)} />
        <StatChip label={`Period ${KGF_CURRENT_PERIOD.label} (D)`} value={`17 Jul 2026 → 16 Jul 2027 · ${dCurrent}d`} />
        <StatChip label="Crystallization Date" value={kgfDate(KGF_CURRENT_PERIOD.end)} />
        <StatChip label={`Next ${KGF_NEXT_PERIOD.label} (D — leap)`} value={`${dNext}d · 29 Feb 2028`} />
      </div>

      {/* Live crystallization projection at the closing NAV */}
      <div className="mt-3 rounded-lg border border-[#F97316]/25 bg-[#F97316]/5 p-3">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-orange-200">
          Year-end crystallization projection — Step 3 (full 15%, NO d/D proration)
        </p>
        {projection ? (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            <StatChip label="Investors" value={`${projection.rows.length}`} />
            <StatChip label="Eligible (P > 0)" value={`${projection.eligibleCount} of ${projection.rows.length}`} />
            <div className="rounded-md border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-200">Total Performance Fee</p>
              <p className="text-sm font-bold tabular-nums text-white">{rs(projection.totalFee)}</p>
            </div>
            <StatChip
              label="Cancelled Shares (F ÷ N)"
              value={projection.totalCancelledShares.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            />
            <StatChip label="NAV/share After" value={rs(projection.navAfter)} />
          </div>
        ) : (
          <p className="text-sm text-slate-400">Enter a positive closing NAV to project the crystallization.</p>
        )}
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          F = ROUND(15% × max(0, V − W), 2) — no time factor at year-end (profit already reflects the
          holding period). Cancelled shares C = F ÷ N come from the ROUNDED fee; W_new = max(W, V − F)
          never moves down; the fund&apos;s NAV/share is unchanged because only fee-payers&apos; shares are
          cancelled. Workbook check at NAV 10.00: 53 of 85 eligible · Rs 3,201.81 · 320.18 shares.
        </p>
      </div>

      {/* AI & Algo allocation + recent performance fees */}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#F97316]" />
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">AI &amp; Algo Allocation</p>
          </div>
          <p className="mt-1 text-lg font-bold tabular-nums text-white">{rs(aiAlgo)}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            10% × Net Asset ({rs(fundNav)}) — the workbook&apos;s AI &amp; Algo band (Dashboard G71 = G52 × 10%).
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-[#FDBA74]" />
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Performance Fees Collected on Exits</p>
          </div>
          {perfFeeRows.length === 0 ? (
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              None collected yet. Mid-year exits pay F = ROUND(15% × max(0, P_k) × d ÷ D, 2) — withheld
              automatically on every redemption and credited to the Bank (Accounts → Bank Account).
            </p>
          ) : (
            <ul className="mt-1 space-y-1">
              {perfFeeRows.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-300">
                    {kgfDate(l.date)} · {(l.notes ?? '').split('—')[0]?.trim()}
                  </span>
                  <b className="shrink-0 tabular-nums text-emerald-300">+{rs(l.amount)}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recorded Step 4 exits from the workbook ACCOUNTS */}
      <div className="mt-3 overflow-hidden rounded-lg border border-white/10">
        <table className="w-full text-xs">
          <thead className="bg-[#0d2c4d] text-slate-300">
            <tr>
              <th className="px-3 py-1.5 text-left font-semibold">Recorded Exit (workbook ACCOUNTS)</th>
              <th className="px-3 py-1.5 text-right font-semibold">Shares</th>
              <th className="px-3 py-1.5 text-right font-semibold">NAV</th>
              <th className="px-3 py-1.5 text-right font-semibold">Bank Debit</th>
              <th className="px-3 py-1.5 text-right font-semibold">Left</th>
            </tr>
          </thead>
          <tbody>
            {KGF_HISTORICAL_EXITS.map((e) => (
              <tr key={`${e.investor}-${e.date}`} className="border-t border-white/5 text-slate-200">
                <td className="px-3 py-1.5">
                  {kgfDate(e.date)} · <b>{e.investor}</b>
                  <span className="ml-1.5 text-[10px] text-slate-500">{e.note}</span>
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {e.shares.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{rs(e.nav)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums text-rose-300">−{rs(e.amount)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {e.remainingShares.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}
