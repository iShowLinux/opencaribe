
const { chromium } = require('@playwright/test');
(async()=>{
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext(); await ctx.addCookies([{name:'NEXT_LOCALE',value:'en',url:'https://opencaribe.vercel.app'}]);
  const p=await ctx.newPage();
  await p.goto('https://opencaribe.vercel.app/login',{timeout:60000}); await p.waitForTimeout(900);
  await p.fill('#email','escrow_1795918301657@example.com'); await p.fill('#password','correct-horse-battery');
  await p.locator('form.grid button[type="submit"]').click(); await p.waitForURL('https://opencaribe.vercel.app/',{timeout:30000});
  await p.goto('https://opencaribe.vercel.app/tt/l/bf5c0157-a40b-4e66-8137-b46880824466',{timeout:60000}); await p.waitForTimeout(2000);
  let body=await p.textContent('body');
  console.log('escrow card visible:', body.includes('Payment held in escrow'));
  const btn=p.getByRole('button',{name:/Confirm receipt/});
  console.log('confirm button:', await btn.count());
  if (await btn.count()) { await btn.first().click(); await p.waitForTimeout(2500); }
  await p.goto('https://opencaribe.vercel.app/account',{timeout:60000}); await p.waitForTimeout(2000);
  body=await p.textContent('body');
  console.log('purchases card:', body.includes('My purchases'), '| completed badge:', body.includes('completed'));
  await b.close();
})();
