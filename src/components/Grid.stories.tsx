import type { Meta, StoryObj } from '@storybook/react-vite';

import { Grid } from './Grid.tsx';
import { Stat } from './Stat.tsx';

const meta = { title: 'Acme/Grid', component: Grid } satisfies Meta<typeof Grid>;
export default meta;

type Story = StoryObj<typeof meta>;

export const ThreeColumns: Story = {
  args: {
    columns: 3,
    children: (
      <>
        <Stat label="Revenue" value="$48.2k" delta="+12.4%" trend="up" />
        <Stat label="Orders" value="1,204" delta="-3.1%" trend="down" />
        <Stat label="Refund rate" value="1.8%" delta="0.0%" trend="flat" />
      </>
    ),
  },
};
