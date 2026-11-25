import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { bankFor, loadData } from './helpers.ts';
import { gradeAnswer } from '../src/lib/grade.ts';
import type { ChoiceQuestion } from '../src/lib/types.ts';

type SourceQuestion = { id: string; module: number; type: string; prompt: string; choices: {id: string; text: string}[]; answer: string; explanation: string; sources: string[]; difficulty: string };
const counts: Record<string, Record<number, number>> = { sa1: {1:10,2:8,3:17,4:15}, sa2: {5:15,6:20,7:15}, sa3: {8:18,9:18,10:14}, final: Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,10])) };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

test('Mobile Programming banks preserve authoring content and match the approved composition', () => {
  const data = loadData();
  const allIds = new Set<string>();
  for (const name of Object.keys(counts)) {
    const source = read(`data/sources/mobprog-${name}-mock-exam.json`) as {questions: SourceQuestion[]};
    const bank = bankFor('mobprog', `${name}-mock-exam`, data);
    assert.equal(bank.questions.length, name === 'final' ? 100 : 50);
    assert.equal(bank.examTimerMinutes, name === 'final' ? 120 : 60);
    assert.equal(bank.shuffleChoices, true);
    assert.equal(bank.shuffleQuestions, true);
    assert.deepEqual(Object.fromEntries(Object.keys(counts[name]!).map(m => [m, source.questions.filter(q => q.module === Number(m)).length])), counts[name]);
    assert.equal(source.questions.filter(q => q.type === 'mcq').length, name === 'final' ? 70 : 35);
    assert.equal(source.questions.filter(q => q.type === 'true_false').length, name === 'final' ? 30 : 15);
    for (const [level, percentage] of [['easy',.3],['medium',.5],['hard',.2]] as const) assert.equal(source.questions.filter(q => q.difficulty === level).length, source.questions.length * percentage);
    for (const [index, q] of source.questions.entries()) {
      assert.ok(!allIds.has(q.id)); allIds.add(q.id);
      assert.match(q.sources[0]!, /Module .*\.pdf, page \d+$/);
      assert.ok(q.explanation.trim());
      const stored = bank.questions[index] as ChoiceQuestion;
      assert.equal(stored.id, q.id); assert.equal(stored.prompt, q.prompt);
      assert.equal(stored.type, q.type === 'mcq' ? 'single' : 'truefalse');
      assert.deepEqual(stored.choices.map(c => ({id:c.id,text:c.text})), q.choices);
      assert.deepEqual(stored.sources, q.sources); assert.equal(stored.explanation, q.explanation);
      assert.equal(stored.difficulty, q.difficulty);
      assert.deepEqual(stored.choices.filter(c => c.correct).map(c => c.id), [q.answer]);
      assert.equal(gradeAnswer(stored, {kind:'choice', choiceIds:[q.answer]}), true);
    }
  }
  assert.equal(allIds.size, 250);
});

test('Mobile Programming guides contain every requested module and five recall controls each', () => {
  const data = loadData();
  const course = data.catalog.courses.find(c => c.id === 'mobprog')!;
  assert.equal(course.studyGuides.length, 4);
  for (const [name, expected] of Object.entries(counts)) {
    const guide = course.studyGuides.find(g => g.id === `${name}-study-guide`)!;
    assert.ok(guide); assert.ok(existsSync(new URL(`../public${guide.artifactPath}`, import.meta.url)));
    const html = readFileSync(new URL(`../public${guide.artifactPath}`, import.meta.url), 'utf8');
    for (const module of Object.keys(expected)) {
      assert.match(html, new RegExp(`id="m${module}"`));
      assert.match(html, new RegExp(`data-module="${module}"`));
    }
    assert.equal((html.match(/<h3>Recall checks<\/h3>/g) || []).length, Object.keys(expected).length);
    assert.match(html, /Reset completion/);
  }
});
