const assert = require('node:assert/strict');
const test = require('node:test');
const Place = require('./Place');

function makePlace(overrides = {}) {
  return new Place({
    title: 'Fresh tomatoes',
    address: 'Nashik, Maharashtra',
    description: 'Farm fresh tomatoes ready for market.',
    category: 'vegetables',
    quantityAvailable: 25,
    price: 32,
    ...overrides,
  });
}

test('accepts supported produce categories and defaults legacy listings to Other', () => {
  for (const category of ['fruits', 'vegetables', 'grains-flour', 'pulses', 'spices', 'dairy', 'seeds-nuts', 'other']) {
    assert.equal(makePlace({category}).validateSync(), undefined);
  }
  assert.equal(new Place({title: 'Old listing'}).category, 'other');
});

test('rejects unknown categories and negative available quantity', () => {
  assert.equal(makePlace({category: 'electronics'}).validateSync().errors.category.kind, 'enum');
  assert.equal(makePlace({quantityAvailable: -1}).validateSync().errors.quantityAvailable.kind, 'min');
});
