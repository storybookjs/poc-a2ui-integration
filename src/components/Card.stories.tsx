import type { Meta, StoryObj } from '@storybook/react-vite';

import { Card } from './Card.tsx';
import { ProgressBar } from './ProgressBar.tsx';

const meta = { title: 'Acme/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;

type Story = StoryObj<typeof meta>;

export const WithContent: Story = {
  args: {
    title: 'Storage',
    subtitle: 'Across all workspaces',
    children: (
      <>
        <ProgressBar label="Documents" value={62} />
        <ProgressBar label="Media" value={88} tone="warning" />
      </>
    ),
  },
};
