import type { Meta, StoryObj } from '@storybook/react-vite';

import { BarChart } from './BarChart.tsx';

const meta = { title: 'Acme/BarChart', component: BarChart } satisfies Meta<typeof BarChart>;
export default meta;

type Story = StoryObj<typeof meta>;

export const WeeklyOrders: Story = {
  args: {
    data: [
      { label: 'Mon', value: 132 },
      { label: 'Tue', value: 168 },
      { label: 'Wed', value: 154 },
      { label: 'Thu', value: 201 },
      { label: 'Fri', value: 187 },
      { label: 'Sat', value: 96 },
      { label: 'Sun', value: 74 },
    ],
  },
};
