import './acme.css';

export interface DataTableColumn {
  /** Key of the row field this column shows. */
  key: string;
  /** Column header text. */
  label: string;
  /** Text alignment. Use `right` for numbers. */
  align?: 'left' | 'right';
}

export interface DataTableProps {
  /** The columns, in display order. */
  columns: DataTableColumn[];
  /** One object per row, keyed by column `key`. */
  rows: Record<string, string | number>[];
  /** A short description of the table shown above it. */
  caption?: string;
}

/** A simple table for tabular records. */
export const DataTable = ({ columns, rows, caption }: DataTableProps) => (
  <table className="acme-table">
    {caption && <caption>{caption}</caption>}
    <thead>
      <tr>
        {columns.map((column) => (
          <th key={column.key} className={column.align === 'right' ? 'acme-table__cell--right' : undefined}>
            {column.label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map((row, index) => (
        <tr key={index}>
          {columns.map((column) => (
            <td key={column.key} className={column.align === 'right' ? 'acme-table__cell--right' : undefined}>
              {row[column.key]}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
