'use client';
import { fmtAZN, fmtNum } from '@/lib/constants';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, LineChart, Line, ReferenceLine, Cell, PieChart, Pie } from 'recharts';

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'];
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
};
const tip = { contentStyle: { borderRadius: 12, border: '1px solid #D9E4F2', boxShadow: '0 8px 24px rgba(17,47,82,.12)', fontSize: 13 }, formatter: (v: any) => fmtAZN(v) };

export function IncomeExpenseChart({ data, height = 260 }: { data: { month: string; income: number; expense: number; profit: number }[]; height?: number }) {
  const d = data.map((x) => ({ ...x, label: monthLabel(x.month), income: Number(x.income), expense: Number(x.expense), profit: Number(x.profit) }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={d} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barGap={4}>
        <CartesianGrid vertical={false} stroke="#E8EEF7" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 12 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 12 }} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip {...tip} cursor={{ fill: '#F3F8FF' }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
        <Bar dataKey="income" name="Gəlir" fill="#1451BA" radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey="expense" name="Xərc" fill="#94B9F2" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SimpleBars({ data, x, y, height = 240, color = '#1451BA', money = true }: { data: any[]; x: string; y: string; height?: number; color?: string; money?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#E8EEF7" />
        <XAxis dataKey={x} tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 12 }} interval={0} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 12 }} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip {...tip} formatter={(v: any) => (money ? fmtAZN(v) : fmtNum(v))} cursor={{ fill: '#F3F8FF' }} />
        <Bar dataKey={y} fill={color} radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CashflowChart({ scenarios, height = 280 }: { scenarios: { label: string; cashflow: { month: number; cumulative: number }[] }[]; height?: number }) {
  const colors = ['#94B9F2', '#1451BA', '#0E3577'];
  const rows = scenarios[0].cashflow.map((c, i) => Object.fromEntries([['month', `${c.month}-ci ay`], ...scenarios.map((s) => [s.label, s.cashflow[i].cumulative])]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#E8EEF7" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 11 }} interval={1} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6B7F99', fontSize: 12 }} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip {...tip} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
        <ReferenceLine y={0} stroke="#DC2626" strokeDasharray="4 4" />
        {scenarios.map((s, i) => <Line key={s.label} type="monotone" dataKey={s.label} stroke={colors[i]} strokeWidth={i === 1 ? 3 : 2} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

const PIE = ['#1451BA', '#2F6BD0', '#5B8FE0', '#94B9F2', '#C5DAFB', '#0E3577', '#3D5573', '#6B7F99', '#B3CCF6', '#E3EEFF'];
export function Donut({ data, nameKey, valueKey, height = 220 }: { data: any[]; nameKey: string; valueKey: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data.map((d) => ({ ...d, [valueKey]: Number(d[valueKey]) }))} dataKey={valueKey} nameKey={nameKey} innerRadius="58%" outerRadius="90%" paddingAngle={2} stroke="none">
          {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
        </Pie>
        <Tooltip {...tip} />
      </PieChart>
    </ResponsiveContainer>
  );
}
export const PIE_COLORS = PIE;
