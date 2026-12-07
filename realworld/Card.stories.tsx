import type { Meta, StoryObj } from '@storybook/react-vite';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';

const meta = { title: 'MUI/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    variant: 'outlined',
    children: <Typography sx={{ p: 2 }}>Card content</Typography>,
  },
};
