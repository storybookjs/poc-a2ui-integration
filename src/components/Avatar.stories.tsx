import type { Meta, StoryObj } from '@storybook/react-vite';

import { Avatar } from './Avatar.tsx';

const meta = { title: 'Acme/Avatar', component: Avatar } satisfies Meta<typeof Avatar>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Initials: Story = { args: { name: 'Mila Palkovic' } };
export const Small: Story = { args: { name: 'Jonas Weber', size: 'sm' } };
