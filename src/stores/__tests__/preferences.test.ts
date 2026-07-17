import { usePreferences } from '../preferences';
import { preferencesStorage } from '@/services/storage';

describe('appearance preference persistence', () => {
  beforeEach(() => {
    preferencesStorage.clearAll();
    usePreferences.setState({
      theme: 'dark',
      background: 'none',
      motion: true,
      selectedSemester: null,
    });
  });
  test('persists appearance while excluding account-specific semester choice', () => {
    usePreferences.getState().setTheme('light');
    usePreferences.getState().setBackground('planet');
    usePreferences.getState().setMotion(false);
    usePreferences.getState().setSemester(5);
    const saved = JSON.parse(preferencesStorage.getString('appearance')!);
    expect(saved.state).toEqual({ theme: 'light', background: 'planet', motion: false });
    expect(saved.state.selectedSemester).toBeUndefined();
  });
  test('rejects unknown background choices', () => {
    usePreferences.getState().setBackground('night');
    usePreferences.getState().setBackground('../../secret');
    expect(usePreferences.getState().background).toBe('night');
  });
  test('safely hydrates invalid persisted preference fields', async () => {
    preferencesStorage.set(
      'appearance',
      JSON.stringify({
        version: 1,
        state: { theme: 'invalid', background: 'missing', motion: 'true' },
      }),
    );
    await usePreferences.persist.rehydrate();
    expect(usePreferences.getState()).toMatchObject({
      theme: 'dark',
      background: 'none',
      motion: true,
    });
  });
});
