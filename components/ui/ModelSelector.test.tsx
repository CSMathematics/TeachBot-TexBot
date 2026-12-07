import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ModelSelector } from './ModelSelector';
import { SettingsProvider } from '../../contexts/SettingsContext';
import { clearModelCache } from '../../services/modelFetcher';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SettingsProvider>{children}</SettingsProvider>
);

describe('ModelSelector', () => {
  beforeEach(() => {
    localStorage.clear();
    clearModelCache();
    vi.restoreAllMocks();
  });

  it('displays accurate counts for "Όλα" and provider tabs even when switching tabs or searching', async () => {
    localStorage.setItem('edutex-settings', JSON.stringify({
      provider: 'nvidia',
      nvidiaApiKey: 'nv-key',
      geminiApiKey: 'gem-key',
      nvidiaModel: 'nvidia/nemotron-3-ultra-550b-a55b',
    }));

    vi.stubGlobal('fetch', vi.fn((url: string) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            models: [
              { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
            ],
          }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: [] }) });
    }));

    render(<ModelSelector pagePath="/create" />, { wrapper });

    // Wait for initial preload fetch to warm cache
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    });

    // Open dropdown — opens immediately from cache
    fireEvent.click(screen.getByRole('button', { name: 'Επιλογή μοντέλου AI' }));

    const allTab = screen.getByRole('tab', { name: /Όλα/ });
    const nvidiaTab = screen.getByRole('tab', { name: /NVIDIA NIM/ });
    const geminiTab = screen.getByRole('tab', { name: /Google Gemini/ });

    // 8 NVIDIA models + 2 Gemini models = 10 total
    expect(allTab).toHaveTextContent('10');
    expect(nvidiaTab).toHaveTextContent('8');
    expect(geminiTab).toHaveTextContent('2');

    // Switch to Google Gemini tab — "Όλα" MUST still show 10, not 2!
    fireEvent.click(geminiTab);
    expect(allTab).toHaveTextContent('10');
    expect(nvidiaTab).toHaveTextContent('8');
    expect(geminiTab).toHaveTextContent('2');

    // Search filters all tab counts consistently and keeps tabs/search visible even on 0 results
    const searchInput = screen.getByRole('searchbox', { name: 'Αναζήτηση μοντέλου' });
    fireEvent.change(searchInput, { target: { value: 'Nemotron' } });
    expect(allTab).toHaveTextContent('4');
    expect(nvidiaTab).toHaveTextContent('4');
    expect(geminiTab).toHaveTextContent('0');
    expect(screen.getByText('Δεν βρέθηκαν μοντέλα')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Αναζήτηση μοντέλου' })).toBeInTheDocument();
  });

  it('loads models once and opens instantaneously on subsequent clicks without re-fetching', async () => {
    localStorage.setItem('edutex-settings', JSON.stringify({
      provider: 'gemini',
      geminiApiKey: 'gem-key',
      geminiModel: 'gemini-2.5-flash',
    }));

    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          models: [
            { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        }),
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ModelSelector pagePath="/worksheet" />, { wrapper });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const trigger = screen.getByRole('button', { name: 'Επιλογή μοντέλου AI' });

    // First open
    fireEvent.click(trigger);
    expect(screen.queryByText('Φόρτωση μοντέλων...')).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Gemini 2\.5 Flash/i })).toBeInTheDocument();

    // Close and open again
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(trigger);

    expect(screen.queryByText('Φόρτωση μοντέλων...')).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Gemini 2\.5 Flash/i })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Manual refresh triggers a new fetch
    fireEvent.click(screen.getByRole('button', { name: 'Ανανέωση λίστας μοντέλων' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('toggles favorite state cleanly without nested button click propagation', async () => {
    localStorage.setItem('edutex-settings', JSON.stringify({
      provider: 'nvidia',
      nvidiaApiKey: 'nv-key',
      nvidiaModel: 'nvidia/nemotron-3-ultra-550b-a55b',
    }));

    render(<ModelSelector pagePath="/create" />, { wrapper });

    fireEvent.click(screen.getByRole('button', { name: 'Επιλογή μοντέλου AI' }));

    const favButtons = await screen.findAllByRole('button', { name: 'Προσθήκη στα αγαπημένα' });
    fireEvent.click(favButtons[0]);

    // Popover stays open and favorite button updates immediately
    expect(screen.getByRole('dialog', { name: 'Επιλογή μοντέλου AI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Αφαίρεση από τα αγαπημένα' })).toHaveAttribute('aria-pressed', 'true');
  });
});
