const assert = require('node:assert/strict');
const test = require('node:test');
const User = require('./User');

function makeUser(role) {
  return new User({
    name: 'Test User',
    email: 'test@example.com',
    password: 'hashed-password',
    ...(role === undefined ? {} : {role}),
  });
}

test('requires a supported role on new user accounts', () => {
  assert.equal(makeUser('farmer').validateSync(), undefined);
  assert.equal(makeUser('vendor').validateSync(), undefined);
  assert.equal(makeUser('delivery').validateSync(), undefined);
  assert.equal(makeUser().validateSync().errors.role.kind, 'required');
  assert.equal(makeUser('admin').validateSync().errors.role.kind, 'enum');
});
