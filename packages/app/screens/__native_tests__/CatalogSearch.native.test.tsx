/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { CatalogSection } from '../commerce/CatalogSection';
import { catalogPage } from '../../storefront/shop-catalog';
import { renderScreen } from './render';

jest.mock('../../storefront/shop-catalog', () => ({
  catalogCategories: async () => [],
  catalogPage: jest.fn(),
}));
jest.mock('../commerce/CatalogGrid', () => ({ CatalogGrid: () => null }));
jest.mock('../commerce/catalog-feedback-entry', () => ({
  CatalogCategoryChips: () => null,
  CatalogFeedback: () => null,
}));

// Native Expo UI is not loaded by the test renderer. Keep the real search
// control and substitute only the platform text entry host.
jest.mock('@acme/ui/html', () => ({
  ...jest.requireActual('@acme/ui/html'),
  Input: jest.requireActual('react-native').TextInput,
}));

const fetchPage = jest.mocked(catalogPage);

beforeEach(() => fetchPage.mockReset().mockResolvedValue({ products: [], nextOffset: null }));

it.each([
  ['Shop', 'newest'],
  ['Find furniture', 'relevance'],
] as const)('%s submits typed search and clears back to browse', async (title, defaultOrder) => {
  await renderScreen(<CatalogSection title={title} defaultOrder={defaultOrder} />);
  const field = () => screen.getByLabelText('Search furniture');
  expect(fetchPage).toHaveBeenLastCalledWith({ query: '', categoryId: '', order: 'newest', offset: 0 }, 'app');
  await act(async () => { await fireEvent.changeText(field(), 'w'); });
  expect(screen.getByText('Enter at least two characters to search.')).toBeOnTheScreen();
  await act(async () => { await fireEvent.changeText(field(), 'walnut'); });
  await act(async () => { await fireEvent(field(), 'submitEditing'); });
  expect(fetchPage).toHaveBeenLastCalledWith({ query: 'walnut', categoryId: '', order: 'relevance', offset: 0 }, 'app');
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Clear search' })); });
  expect(field().props.value).toBe('');
  expect(fetchPage).toHaveBeenLastCalledWith({ query: '', categoryId: '', order: 'newest', offset: 0 }, 'app');
});

it('removes the previous query when an edit leaves one letter', async () => {
  await renderScreen(<CatalogSection />);
  const field = screen.getByLabelText('Search furniture');
  await act(async () => { await fireEvent.changeText(field, 'chair'); });
  await act(async () => { await fireEvent(field, 'submitEditing'); });
  await act(async () => { await fireEvent.changeText(field, 'c'); });
  expect(field.props.value).toBe('c');
  expect(screen.getByText('Enter at least two characters to search.')).toBeOnTheScreen();
  expect(fetchPage).toHaveBeenLastCalledWith({ query: '', categoryId: '', order: 'newest', offset: 0 }, 'app');
});
