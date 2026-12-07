import type { Meta, StoryObj } from '@storybook/react-vite';
import Avatar from '@mui/material/Avatar';

const meta = { title: 'MUI/Avatar', component: Avatar } satisfies Meta<typeof Avatar>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { alt: 'Mila Palkovic', children: 'MP' } };
