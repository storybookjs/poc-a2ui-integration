import type { Meta, StoryObj } from '@storybook/react-vite';

import { Heading } from './Heading.tsx';

const meta = { title: 'Acme/Heading', component: Heading } satisfies Meta<typeof Heading>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Page: Story = { args: { level: 1, children: 'Sales overview' } };
export const Section: Story = { args: { level: 2, children: 'This quarter' } };
