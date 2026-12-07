import type { Meta, StoryObj } from '@storybook/react-vite';

import { Stat } from './Stat.tsx';

const meta = { title: 'Acme/Stat', component: Stat } satisfies Meta<typeof Stat>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Up: Story = { args: { label: 'Monthly revenue', value: '$48.2k', delta: '+12.4%', trend: 'up' } };
export const Down: Story = { args: { label: 'Churn', value: '2.3%', delta: '+0.4%', trend: 'down' } };
export const NoDelta: Story = { args: { label: 'Active seats', value: '318' } };
