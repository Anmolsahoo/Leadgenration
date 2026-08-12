import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../../app/providers';
import { RegisterPage } from './register-page';

describe('RegisterPage', () => {
  it('validates account information before sending it', async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'wrong' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must contain at least 12 characters/i)).toBeInTheDocument();
  });
});
