import type { Meta, StoryObj } from '@storybook/react-vite';

import { DataTable } from './DataTable.tsx';

const meta = { title: 'Acme/DataTable', component: DataTable } satisfies Meta<typeof DataTable>;
export default meta;

type Story = StoryObj<typeof meta>;

export const TopCustomers: Story = {
  args: {
    caption: 'Top customers by revenue',
    columns: [
      { key: 'customer', label: 'Customer' },
      { key: 'plan', label: 'Plan' },
      { key: 'revenue', label: 'Revenue', align: 'right' },
    ],
    rows: [
      { customer: 'Northwind', plan: 'Enterprise', revenue: '$12,400' },
      { customer: 'Globex', plan: 'Team', revenue: '$8,150' },
      { customer: 'Initech', plan: 'Team', revenue: '$6,720' },
    ],
  },
};
