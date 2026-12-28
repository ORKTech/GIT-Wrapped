import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  LanguageStat,
  NamedCount,
  RepositoryStats,
} from "../types/models";

const tooltipStyle = {
  backgroundColor: "rgba(17, 17, 26, 0.96)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "12px",
  color: "#f8fafc",
  fontSize: "12px",
};

export function MonthlyTrendChart({
  data,
  height = 240,
}: {
  data: NamedCount[];
  height?: number;
}) {
  const short = data.map((d) => ({ ...d, short: d.label.slice(0, 3) }));
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <AreaChart data={short} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="commitArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.55} />
              <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="short" stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="commits"
            name="Commits"
            stroke="#a78bfa"
            strokeWidth={2.5}
            fill="url(#commitArea)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeekdayBarChart({
  data,
  height = 220,
}: {
  data: NamedCount[];
  height?: number;
}) {
  const short = data.map((d) => ({ ...d, short: d.label.slice(0, 3) }));
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={short} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <XAxis dataKey="short" stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="commits" name="Commits" radius={[6, 6, 0, 0]} fill="#ec4899" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HourDistributionChart({
  data,
  height = 220,
}: {
  data: NamedCount[];
  height?: number;
}) {
  const formatted = data.map((d) => ({ ...d, hour: d.label.slice(0, 2) }));
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={formatted} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <XAxis dataKey="hour" stroke="#71718a" fontSize={10} tickLine={false} axisLine={false} interval={2} />
          <YAxis stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="commits" name="Commits" radius={[4, 4, 0, 0]} fill="#06b6d4" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LanguageDonutChart({
  languages,
  height = 240,
}: {
  languages: LanguageStat[];
  height?: number;
}) {
  const top = languages.slice(0, 7);
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={top}
            dataKey="percentage"
            nameKey="language"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={92}
            paddingAngle={2}
          >
            {top.map((entry) => (
              <Cell key={entry.language} fill={entry.color} stroke="transparent" />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number) => [`${value.toFixed(1)}%`, "Share"]}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RepoComparisonChart({
  repos,
  height = 240,
}: {
  repos: RepositoryStats[];
  height?: number;
}) {
  const top = repos.slice(0, 8);
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart
          data={top}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
        >
          <XAxis type="number" stroke="#71718a" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            stroke="#a1a1b5"
            fontSize={11}
            width={110}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="commits" name="Commits" radius={[0, 6, 6, 0]} fill="#8b5cf6" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
