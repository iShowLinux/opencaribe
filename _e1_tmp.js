
const { chromium } = require('@playwright/test');
(async()=>{
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext(); await ctx.addCookies([{name:'NEXT_LOCALE',value:'en',url:'https://opencaribe.vercel.app'}]);
  const p=await ctx.newPage();
  const stamp=Date.now();
  const email=`escrow_${stamp}@example.com`;
  await p.goto('https://opencaribe.vercel.app/register',{timeout:60000}); await p.waitForTimeout(900);
  await p.fill('#name','Escrow Tester'); await p.fill('#email',email); await p.fill('#password','correct-horse-battery');
  await p.locator('form.grid button[type="submit"]').click(); await p.waitForURL('https://opencaribe.vercel.app/',{timeout:30000});
  console.log('EMAIL='+email);
  await b.close();
})();
