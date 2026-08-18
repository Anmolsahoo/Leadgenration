import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { LandingPage } from './landing-page';

describe('LandingPage', () => {
  afterEach(() => {
    cleanup();
  });

  it('presents the product and primary action', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: /find local businesses.+build better leads/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start finding leads/i })).toHaveAttribute(
      'href',
      '/register',
    );
  });
});
