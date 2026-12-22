import {test} from 'node:test';
import assert from 'node:assert/strict';
import {giftCheckoutEnabled} from '../src/booking/gift-mode.js';

test('PayMongo test checkout works on the hosted customer site',()=>{
  assert.equal(giftCheckoutEnabled('test','book.mozifi.ph'),true);
});

test('live checkout remains available on hosted and local sites',()=>{
  for(const host of ['book.mozifi.ph','localhost'])
    assert.equal(giftCheckoutEnabled('live',host),true);
});

test('demo checkout stays limited to loopback hosts',()=>{
  for(const host of ['localhost','127.0.0.1','[::1]'])
    assert.equal(giftCheckoutEnabled('demo',host),true,host);
  for(const host of ['book.mozifi.ph','localhost.example.com'])
    assert.equal(giftCheckoutEnabled('demo',host),false,host);
});

test('disabled and unrecognized modes cannot start checkout',()=>{
  for(const host of ['book.mozifi.ph','localhost'])
    for(const mode of ['disabled',undefined,'','unknown'])
      assert.equal(giftCheckoutEnabled(mode,host),false,`${host}: ${mode}`);
});
