// Local Vite mock only: legacy account, deferred visit, retry, then next login.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const base = new URL(process.env.UI_TEST_URL || 'http://127.0.0.1:5196');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
await mkdir('.impeccable/review',{recursive:true});
try {
  for (const [mode,width,height] of [['mobile',390,844],['desktop',1440,900]]) {
    const page = await browser.newPage({viewport:{width,height}});
    await page.route(/^https?:/,route=>new URL(route.request().url()).origin===base.origin ? route.continue() : route.abort());
    await page.goto(new URL('/login',base).href);
    assert.equal(await page.evaluate(async()=>(await import('/src/api/index.js')).apiMode),'mock');
    const login = async(email='carlos@misiones.org')=>{
      await page.getByRole('textbox',{name:'Correo electrónico'}).fill(email);
      await page.getByLabel('Contraseña',{exact:true}).fill('local-test-only');
      await page.getByRole('button',{name:'Entrar a la plataforma'}).click();
      await page.waitForURL(u=>u.pathname==='/noticias');
    };
    await page.getByRole('button',{name:'Ahora no'}).click();
    await login();
    const dialog = page.getByRole('dialog',{name:'Confirma tu iglesia'});
    await dialog.waitFor();
    assert.equal(await page.locator('dialog[open]').count(),1);
    await dialog.getByRole('button',{name:'Más tarde'}).click();
    const logout = page.locator('button[aria-label="Cerrar sesión"]');
    await logout.click();
    await login();
    await dialog.waitFor();
    const confirm=dialog.getByRole('button',{name:'Confirmar mi sede'});
    assert.ok(await confirm.isDisabled());
    await dialog.getByRole('searchbox').fill('cabecera del llano');
    const rows = dialog.locator('.sede-results button');
    await rows.first().waitFor();
    await page.screenshot({path:'.impeccable/review/confirmar-sede-'+mode+'.png'});
    assert.ok(await dialog.evaluate(el=>el.scrollWidth <= el.clientWidth));
    await rows.first().click();
    await page.evaluate(async()=>{
      const {api} = await import('/src/api/index.js');
      const original = api.perfiles.update;
      api.perfiles.update = async (...args)=>{api.perfiles.update=original;throw Error('prueba local de conexión');};
    });
    await confirm.click();
    await dialog.getByRole('alert').waitFor();
    await confirm.click();
    await dialog.waitFor({state:'detached'});
    await logout.click();
    await login();
    await logout.waitFor();
    assert.ok(await page.evaluate(async()=>(await (await import('/src/api/index.js')).api.auth.getSession()).user.congregationId<0));
    assert.equal(await dialog.count(),0);
    // Linking one member must never hide the prompt for a different member.
    await logout.click();
    await login('maria@misiones.org');
    await dialog.waitFor();
    await page.close();
    console.log(mode+': aplazamiento, reingreso, error recuperable, confirmación y segunda cuenta OK');
  }
} finally {await browser.close();}
