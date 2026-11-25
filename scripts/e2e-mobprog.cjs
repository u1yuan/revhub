const {chromium}=require('playwright-core');
const fs=require('fs'); const assert=require('node:assert/strict');
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const base=process.env.BASE_URL||'http://127.0.0.1:3100';
(async()=>{const browser=await chromium.launch({headless:true,executablePath});try{
const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
for(const name of ['sa1','sa2','sa3','final']){
 const bank=JSON.parse(fs.readFileSync(`data/assessments/mobprog-${name}-mock-exam.json`));
 await page.goto(`${base}/courses/mobprog/${name}-mock-exam/`);
 await page.getByRole('heading',{name:name==='final'?'Final Mock Exam':`${name.toUpperCase()} Mock Exam`}).waitFor();
 assert.match(await page.locator('.facts').innerText(),/shuffled/);
 await page.getByRole('button',{name:'Start Prep'}).click();
 const before=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),`exam-reviewer:attempt:mobprog-${name}-mock-exam`);
 assert.equal(before.v,4);const q=bank.questions.find(q=>q.id===before.questionIds[0]);
 await page.locator(`label.choice:has(input[value="${q.choices.find(c=>c.correct).id}"])`).click();
 await page.locator('button[type=submit]').click();
 assert.match(await page.locator('.feedback').innerText(),/Correct/);assert.match(await page.locator('.feedback').innerText(),/Sources/);
 await page.reload();await page.locator('.feedback').waitFor();
 const after=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),`exam-reviewer:attempt:mobprog-${name}-mock-exam`);
 assert.deepEqual(after.questionIds,before.questionIds);assert.deepEqual(after.choiceOrders,before.choiceOrders);
 assert.equal(await page.locator('input:checked').count(),1);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Discard attempt'}).click();
 await page.locator('input[value=exam]').check();await page.getByRole('button',{name:'Start Exam'}).click();
 await page.locator('label.choice').first().click();await page.locator('button[type=submit]').click();
 assert.match(await page.locator('.feedback').innerText(),/Answer locked/i);assert.doesNotMatch(await page.locator('.feedback').innerText(),/Correct|Source|Explanation/);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Discard attempt'}).click();
 await page.goto(`${base}/courses/mobprog/study-guides/?guide=${name}-study-guide`);
 const title=(name==='final'?'Final':name.toUpperCase())+' Study Guide';
 const guide=page.frameLocator(`iframe[title="${title}"]`);const box=guide.locator('input[data-module]').first();await box.waitFor();await box.check();
 await page.waitForFunction(key=>!!localStorage.getItem(key),`revhub:mobprog:guide:${name}:v1`);
 await page.reload();await guide.locator('input[data-module]').first().waitFor();await page.waitForTimeout(300);assert.equal(await guide.locator('input[data-module]').first().isChecked(),true);
 const item=guide.locator('details').filter({has:guide.locator('summary')}).first();await item.locator('summary').click();assert.equal(await item.getAttribute('open'),'');
 await guide.getByRole('button',{name:'Reset completion'}).click();await guide.getByRole('button',{name:'Confirm reset'}).click();
 await page.waitForFunction(key=>JSON.stringify(JSON.parse(localStorage.getItem(key)||'{}'))==='{}',`revhub:mobprog:guide:${name}:v1`);
 assert.equal(await guide.locator('input[data-module]').first().isChecked(),false);
 await guide.getByRole('link',{name:'Open mock exam'}).click();await page.waitForURL(`**/courses/mobprog/${name}-mock-exam/`);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(`PASS ${name}: prep, shuffle restore, exam concealment, guide persistence and mobile layout`);
}
assert.deepEqual(errors,[]);await context.close();}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});

