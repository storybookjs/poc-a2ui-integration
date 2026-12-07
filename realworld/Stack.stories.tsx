import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';

const meta = { title: 'MUI/Stack', component: Stack } satisfies Meta<typeof Stack>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    direction: 'row',
    spacing: 2,
    children: (
      <>
        <Chip label="Paid" color="success" />
        <Button variant="contained">Create report</Button>
      </>
    ),
  },
};
