import { fireEvent, render, screen } from '@testing-library/react';
import { ValidationSnackbar } from './ValidationSnackbar';

describe('ValidationSnackbar', () => {
  it('shows the message and closes by the close button', () => {
    const onClose = jest.fn();
    render(
      <ValidationSnackbar message="Укажите имя" onClose={onClose} autoHideDuration={null} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Укажите имя');
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when message is null', () => {
    render(<ValidationSnackbar message={null} onClose={jest.fn()} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
