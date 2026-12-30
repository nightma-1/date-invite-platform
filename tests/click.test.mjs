// Сценарии «Проверка интеграции Shop API» из кабинета Click на фейковом PostgREST.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

Object.assign(process.env, {
  CLICK_SERVICE_ID: '1', CLICK_MERCHANT_ID: '2', CLICK_SECRET_KEY: 'k',
  SUPABASE_URL: 'http://db.test', SUPABASE_SERVICE_ROLE_KEY: 'x',
});

let db;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  const table = url.pathname.split('/').pop();
  const eq = [...url.searchParams].filter(([, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
  const or = url.searchParams.get('or');
  const rows = db[table].filter((r) => eq.every(([k, v]) => String(r[k]) === v)
    && (!or || or.includes(`gift_id.eq.${r.gift_id}`)) && !(table === 'payments' && or && r.method === 'payme'));
  if ((init.method || 'GET') === 'PATCH') {
    rows.forEach((r) => Object.assign(r, JSON.parse(init.body)));
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } });
};
const { default: handler } = await import('../api/click/webhook.js');

const ORDER = '11111111-2222-3333-4444-555555555555';
const reset = (extra = {}) => {
  db = {
    payments: [{ id: 'p1', gift_id: ORDER, invitation_id: null, amount: 19000, status: 'pending', method: 'invoice', purpose: 'gift', click_prepare_id: 77, ...extra }],
    gift_codes: [{ id: ORDER, status: 'pending' }],
  };
};
async function send(action, over = {}, badSign = false) {
  const b = { click_trans_id: '5', service_id: '1', merchant_trans_id: ORDER, amount: '19000', action: String(action), error: '0', sign_time: 't', ...(action === 1 ? { merchant_prepare_id: '77' } : {}), ...over };
  const src = b.click_trans_id + b.service_id + 'k' + b.merchant_trans_id + (action === 1 ? b.merchant_prepare_id : '') + b.amount + b.action + b.sign_time;
  b.sign_string = badSign ? 'bad' : crypto.createHash('md5').update(src).digest('hex');
  let out;
  const res = { status: () => res, json: (j) => { out = j; return res; } };
  await handler({ method: 'POST', query: {}, body: b }, res);
  return out;
}

test('Prepare и Complete, повторный Complete, Prepare по оплаченному', async () => {
  reset();
  const p = await send(0, { param2: 'x', card_number: '1' });
  assert.equal(p.error, 0);
  assert.equal(p.merchant_prepare_id, 77);
  assert.equal((await send(1, {}, true)).error, -1);
  assert.equal((await send(1)).error, 0);
  assert.equal(db.payments[0].status, 'paid');
  assert.equal(db.gift_codes[0].status, 'active');
  assert.equal((await send(1)).error, -4);
  assert.equal((await send(0)).error, -4);
});

test('ошибочные запросы', async () => {
  reset();
  assert.equal((await send(0, {}, true)).error, -1);
  for (const amount of ['19001', '0', '-5', 'abc']) assert.equal((await send(0, { amount })).error, -2);
  assert.equal((await send(0, { merchant_trans_id: '99999999-2222-3333-4444-555555555555' })).error, -5);
  assert.equal((await send(0, { merchant_trans_id: 'nope' })).error, -5);
  assert.equal((await send(5)).error, -3);
  assert.equal(db.payments[0].status, 'pending');
});

test('отменённый и возвращённый платёж не оживает', async () => {
  for (const status of ['failed', 'refunded']) {
    reset({ status });
    assert.equal((await send(1)).error, -9);
    assert.equal((await send(0)).error, -9);
    assert.equal(db.payments[0].status, status);
  }
});
