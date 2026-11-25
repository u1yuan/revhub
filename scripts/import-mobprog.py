"""Validate html-reviewer authoring banks and convert them to RevHub data.

Run: python scripts/import-mobprog.py <authoring-bank.json> [--check]
The html-reviewer skill is required at its standard local installation path.
"""
import argparse
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILDER = Path.home() / '.codex/skills/html-reviewer/scripts/build_reviewer.py'
spec = importlib.util.spec_from_file_location('reviewer_builder', BUILDER)
if spec is None or spec.loader is None:
    raise SystemExit(f'html-reviewer builder unavailable: {BUILDER}')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def convert(data):
    builder.validate(data)
    if not data['id'].startswith('mobprog-'):
        raise ValueError('Mobile Programming bank ID must begin mobprog-')
    questions = []
    for question in data['questions']:
        if question['type'] not in ('mcq', 'true_false'):
            raise ValueError(f"{question['id']}: unsupported assessment type")
        questions.append({
            'id': question['id'],
            'type': 'single' if question['type'] == 'mcq' else 'truefalse',
            'prompt': question['prompt'],
            'instruction': 'Choose one answer.',
            'choices': [{'id': c['id'], 'text': c['text'], 'correct': c['id'] == question['answer']} for c in question['choices']],
            'explanation': question['explanation'],
            'sources': question['sources'],
            'difficulty': question['difficulty'],
            **({'code': question['code']} if 'code' in question else {}),
        })
    return {'id': data['id'], 'questions': questions}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bank', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = json.loads(args.bank.read_text(encoding='utf-8'))
    output = ROOT / 'data/assessments' / f"{data['id']}.json"
    rendered = json.dumps(convert(data), ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if not output.exists() or output.read_text(encoding='utf-8') != rendered:
            raise SystemExit(f'{output}: missing or differs from authoring source')
        print(f'{output}: matches')
    else:
        output.write_text(rendered, encoding='utf-8', newline='\n')
        print(f'Wrote {output}')


if __name__ == '__main__':
    main()
