import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';

test('confirmar una sede conserva otros datos y no sobrescribe otra asignación ya guardada', async () => {
  const server = await createServer({logLevel:'silent',server:{middlewareMode:true},appType:'custom'});
  try {
    const {createMockApi} = await server.ssrLoadModule('/src/api/mockAdapter.js');
    const {officialChurches} = await server.ssrLoadModule('/src/utils/churchCatalog.js');
    const [first,second] = await officialChurches();
    const api = createMockApi();
    const {user} = await api.auth.login({email:'carlos@misiones.org'});
    const confirm = church => api.perfiles.update(user.id,{congregationId:church.id},{onlyIfChurchPending:true});
    const saved = await confirm(first);
    assert.equal(saved.congregationId,first.id);
    assert.equal(saved.district,'d'+first.district);
    for (const key of ['name','email','role','phone','xp']) assert.equal(saved[key],user[key]);
    assert.equal((await confirm(second)).congregationId,first.id);
    await api.auth.logout();
    assert.equal((await api.auth.login({email:user.email})).user.congregationId,first.id);
    // A deliberate later change from Mi perfil still works.
    assert.equal((await api.perfiles.update(user.id,{congregationId:second.id})).congregationId,second.id);
  } finally { await server.close(); }
});
