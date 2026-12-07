import './acme.css';

export interface BarChartDatum {
  /** Category name shown under the bar. */
  label: string;
  /** Height of the bar, in the unit of the chart. */
  value: number;
}

export interface BarChartProps {
  /** One entry per bar, in display order. */
  data: BarChartDatum[];
  /** Height of the plot area in pixels. */
  height?: number;
  /** Shows each value above its bar. */
  showValues?: boolean;
}

/** A vertical bar chart for comparing a handful of categories. */
export const BarChart = ({ data, height = 160, showValues = true }: BarChartProps) => {
  const max = Math.max(1, ...data.map((datum) => datum.value));
  return (
    <figure className="acme-chart" style={{ margin: 0 }}>
      <div className="acme-chart__plot" style={{ height }}>
        {data.map((datum) => (
          <div className="acme-chart__column" key={datum.label}>
            {showValues && <span className="acme-chart__value">{datum.value}</span>}
            <div className="acme-chart__bar" style={{ height: `${(datum.value / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="acme-chart__labels">
        {data.map((datum) => (
          <span className="acme-chart__label" key={datum.label}>
            {datum.label}
          </span>
        ))}
      </div>
    </figure>
  );
};
