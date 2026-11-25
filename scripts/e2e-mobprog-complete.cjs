const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const base=process.env.BASE_URL||'http://127.0.0.1:3100';
(async()=>{const browser=await chromium.launch({headless:true,executablePath});try{const page=await browser.newPage();
for(const name of ['sa1','sa2','sa3','final']){
 const bank=JSON.parse(fs.readFileSync(`data/assessments/mobprog-${name}-mock-exam.json`));const key=`exam-reviewer:attempt:mobprog-${name}-mock-exam`;
 await page.goto(`${base}/courses/mobprog/${name}-mock-exam/`);await page.locator('input[value=exam]').check();await page.getByRole('button',{name:'Start Exam'}).click();
 let saved=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
 for(let i=0;i<bank.questions.length;i++){
  const q=bank.questions.find(q=>q.id===saved.questionIds[i]);const correct=q.choices.find(c=>c.correct);const chosen=i===0?q.choices.find(c=>!c.correct):correct;
  await page.locator(`label.choice:has(input[value="${chosen.id}"])`).click();await page.locator('button[type=submit]').click();
  assert.match(await page.locator('.feedback').innerText(),/locked/i);
  await page.locator('button[type=submit]').click();
 }
 await page.locator('.score__figure').waitFor();assert.match(await page.locator('.score__figure').innerText(),new RegExp(`${bank.questions.length-1} / ${bank.questions.length}`));
 assert.equal(await page.locator('.review__item').count(),bank.questions.length);
 await page.getByRole('button',{name:/Retry 1 incorrect question/}).first().click();
 saved=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);assert.equal(saved.retry,true);assert.equal(saved.questionIds.length,1);
 console.log(`PASS ${name}: complete exam, scoring, review and retry`);
}
await page.goto(`${base}/courses/mobprog/sa1-mock-exam/`);await page.evaluate(()=>sessionStorage.clear());await page.reload();await page.locator('input[value=exam]').check();await page.getByRole('button',{name:'Start Exam'}).click();
await page.evaluate(()=>{let k='exam-reviewer:attempt:mobprog-sa1-mock-exam',a=JSON.parse(sessionStorage.getItem(k));a.startedAt=Date.now()-3601000;a.endsAt=a.startedAt+3600000;sessionStorage.setItem(k,JSON.stringify(a));});await page.reload();await page.locator('.score__figure').waitFor();assert.match(await page.locator('.score__note').innerText(),/Time ran out/);console.log('PASS timeout on reopening');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});

