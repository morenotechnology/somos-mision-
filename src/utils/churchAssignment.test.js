import test from 'node:test';
import assert from 'node:assert/strict';
import { hasDirectoryChurch } from './churchAssignment.js';

test('un nombre o un id del directorio antiguo no confirman una sede IPUC', () => {
  for (const congregationId of [null, undefined, 0, 108, '108', '', 'texto', -2.5]) {
    assert.equal(hasDirectoryChurch({congregation:'Iglesia Central', congregationId}), false);
  }
  assert.equal(hasDirectoryChurch(null), false);
  for (const congregationId of [-206379863912019, '-206379863912019']) {
    assert.equal(hasDirectoryChurch({congregationId}), true);
  }
});
