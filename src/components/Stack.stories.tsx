import type { Meta, StoryObj } from '@storybook/react-vite';

import { Badge } from './Badge.tsx';
import { Button } from './Button.tsx';
import { Stack } from './Stack.tsx';

const meta = { title: 'Acme/Stack', component: Stack } satisfies Meta<typeof Stack>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Vertical: Story = {
  args: {
    children: (
      <>
        <Badge tone="success">Healthy</Badge>
        <Badge tone="warning">Degraded</Badge>
        <Badge tone="danger">Down</Badge>
      </>
    ),
    align: 'start',
  },
};

export const HorizontalSpread: Story = {
  args: {
    direction: 'horizontal',
    spread: true,
    align: 'center',
    children: (
      <>
        <Button variant="ghost">Cancel</Button>
        <Button variant="primary">Save changes</Button>
      </>
    ),
  },
};
