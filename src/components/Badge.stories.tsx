import type { Meta, StoryObj } from '@storybook/react-vite';

import { Badge } from './Badge.tsx';

const meta = { title: 'Acme/Badge', component: Badge } satisfies Meta<typeof Badge>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = { args: { children: 'Draft' } };
export const Success: Story = { args: { tone: 'success', children: 'Paid' } };
export const Danger: Story = { args: { tone: 'danger', children: 'Overdue' } };
