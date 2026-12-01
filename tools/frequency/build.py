"""Build the bundled reference index from 47 local CookPass page-text exports.

Usage: python3 tools/frequency/build.py DIRECTORY  (files named YYYY-MM-DD.txt)
Sources can be browser-copied page text or line-numbered text renderings.
Only the index, original exercises, and topic assignments are distributed.
"""
from collections import Counter, defaultdict
import csv
from difflib import SequenceMatcher
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re
import sys
import subprocess

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
ASSETS = ROOT / 'app/src/main/assets'


def table(name):
    return [row for row in csv.reader((HERE / name).read_text().splitlines(), delimiter='\t')
            if row and not row[0].startswith('#')]


def compact(text):
    return re.sub(r'[^가-힣a-z0-9]', '', text.lower())


def read_paper(path):
    text = re.sub(r'^L\d+: ?', '', path.read_text(), flags=re.M)
    matches = list(re.finditer(r'(?m)^\s*(\d{1,2})번\s+(?:음식조리\s*및\s*위생관리|한식\s*재료관리)[^\n]*\n', text))
    assert [int(m[1]) for m in matches] == list(range(1, 61)), path
    records = []
    for i, match in enumerate(matches):
        card = text[match.end(): matches[i+1].start() if i+1 < 60 else None]
        stem = re.search(r'(?m)^### (.+)', card)
        if not stem:
            stem = re.search(r'(?m)^\s*([^\n]+?)\s*\n(?=\s*(?:1\.\s*)?①)', card)
        answer = re.search(r'(?m)^정답\s+[①②③④]\s*(.+)', card)
        assert stem and answer, (path, i+1)
        records.append((stem[1].strip(), answer[1].strip()))
    return records


@lru_cache(None)
def grams(text):
    value = compact(text)
    return {value[i:i+2] for i in range(len(value)-1)}


def related(left, right):
    a, b = grams(left), grams(right)
    return len(a & b) / max(1, (len(a)*len(b))**0.5)


def build(directory):
    dates = re.findall(r'\d{4}-\d\d-\d\d', (ASSETS / 'catalog.js').read_text())
    assert len(set(dates)) == len(dates) == 47
    papers = {d: read_paper(directory / (d+'.txt')) for d in dates}
    inventory = ['date,questions,numbered_prompt_answer_sha256']
    for date, rows in sorted(papers.items()):
        payload = ''.join(f'{n}\t{s}\t{a}\n' for n, (s,a) in enumerate(rows,1))
        inventory.append(f'{date},60,{hashlib.sha256(payload.encode()).hexdigest()}')
    assert (HERE / 'corpus.csv').read_text().splitlines() == inventory, 'Source snapshot changed; review it before updating the index.'
    names, refs = {}, {}
    negative = re.compile('않|아닌|없는|틀린|먼것|먼가|잘못|거리가먼|제외|적은|가장적|부적')
    for key, name, pattern in table('topics.tsv'):
        names[key], matched = name, []
        pattern = re.compile(pattern)
        for date, rows in papers.items():
            for number, (stem, answer) in enumerate(rows, 1):
                prompt = re.sub(r'\s+', '', stem.lower())
                correct = re.sub(r'\s+', '', answer.lower())
                if pattern.search(prompt) or (not negative.search(prompt) and pattern.search(correct)):
                    matched.append((date, number))
        refs[key] = matched
    for key, date, number, decision in table('review.tsv'):
        ref = (date, int(number))
        assert ref[0] in papers and 1 <= ref[1] <= 60
        if decision == 'exclude' and ref in refs[key]:
            refs[key].remove(ref)
        elif decision == 'include' and ref not in refs[key]:
            refs[key].append(ref)
    refs = {key:sorted(items, key=lambda r:(r[0],-r[1]), reverse=True) for key,items in refs.items()}
    counts = {k:len({d for d,_ in v}) for k,v in refs.items()}
    exercises = json.loads(subprocess.check_output(['node', str(HERE/'read-exercises.cjs')]))
    tags = {k:v.split() for k,v in table('exercises.tsv')}
    extras = table('extra.tsv')
    pool = []
    for group, rows in exercises.items():
        assert len(tags[group]) == len(rows) == 20
        for n, ((s, a), topic) in enumerate(zip(rows, tags[group]), 1):
            if topic != '-':
                pool.append((group, n, topic, s, a))
    for n, (topic,s,a,*_) in enumerate(extras,1):
        pool.append(('extra',n,topic,s,a))
    units, prior_use = {}, Counter()
    for unit, priorities, related_topics in table('units.tsv'):
        primary = priorities.split()
        topics = primary + related_topics.split()
        candidates = [row for row in pool if row[2] in topics and
                      (row[0] == unit or not row[0].startswith('dish-'))]
        # Keep dish applications close to the food: e.g. for kimchi use water activity/curing, not drying equipment.
        candidates = [row for row in candidates if suitable(unit,row)]
        selected, used, stems = [], set(), []
        by_topic = Counter()
        def take(topic, limit):
            if by_topic[topic] >= limit:
                return False
            local = [row for row in candidates if row[2]==topic and row not in [item[0] for item in selected]]
            local.sort(key=lambda row:(row[0]==unit,row[0]=='extra'), reverse=True)
            for row in local:
                _,_,_,prompt,answer = row
                matches = [(related(prompt+' '+answer,' '.join(papers[d][n-1])) - .06*prior_use[d,n],d,n) for d,n in refs[topic] if (d,n) not in used and fits_original(unit,topic,*papers[d][n-1])]
                for _, d, n in sorted(matches,reverse=True):
                    stem = compact(papers[d][n-1][0])
                    if any(stem==x or (abs(len(stem)-len(x))<9 and SequenceMatcher(None,stem,x).ratio()>=.86) for x in stems):
                        continue
                    selected.append((row,d,n)); used.add((d,n)); stems.append(stem); by_topic[topic]+=1
                    return True
            return False
        # Two seats per core concept, then fill in decreasing frequency; cap repeated topics.
        for topic in primary:
            for _ in range(2):
                take(topic,2)
        for cap in (6,8,20):
            for topic in sorted(topics,key=lambda t:-counts[t]):
                while len(selected)<20 and take(topic,cap):
                    pass
            if len(selected)==20:
                break
        assert len(selected)==20, (unit,len(selected),by_topic)
        selected.sort(key=lambda item:-counts[item[0][2]])
        prior_use.update(used)
        units[unit]=[[row[0],row[1],row[2],date,no] for row,date,no in selected]
    summaries=dict(table("summaries.tsv"))
    assert set(summaries)==set(names)
    evidence={}
    for topic, items in refs.items():
        by_date=defaultdict(list)
        for date,no in items:
            by_date[date].append(no)
        evidence[topic]={'name':names[topic],'summary':summaries[topic],'papers':by_date}
    js=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    contents=['"use strict";','// Generated by tools/frequency/build.py from the verified 47-paper snapshot.']
    for key, values in [('MEASURED_TOPICS',evidence),('RANKED_UNITS',units),('PREVIOUS_TOPICS',tags)]:
        contents.append('const '+key+' = {\n'+',\n'.join('  '+js(k)+':'+js(v) for k,v in values.items())+'\n};')
    contents.append('const EXTRA_EXERCISES = '+js([r[1:] for r in extras])+';')
    (ASSETS/'ranked.js').write_text('\n'.join(contents)+'\n')
    return units, counts


# Restrict shared principles to the ingredient or operation taught in this unit.
SOURCE_FILTERS = {
    ('practice-protein','freeze'): '고기|육류|냉동육|쇠고기|식육|드립',
    ('dish-grill','brown'): '마이야르|메일라드|아미노|환원당|비효소',
    ('dish-stir','brown'): '마이야르|메일라드|아미노|환원당|비효소',
    ('dish-soup','egg'): '응고|달걀국|계란국|수란',
    ('dish-jeon','egg'): '응고|결합|부침|후라이|달걀의기능|계란의기능',
    ('dish-jeon','gluten'): '밀가루의종류|튀김|강력분|박력분|글루텐',
    ('dish-raw','ill'): '어패류|어류|장염비브리오|해산|생선|회[를가]|고등어|횟감',
    ('dish-raw','brown'): '효소|사과|과일|감자|과실|깎',
    ('dish-raw','fishcook'): '식초|홍어|탈취|선도',
    ('dish-soup','fishcook'): '어취|냄새|탈취|생강',
    ('dish-porridge','beans'): '팥|콩밥|콩을삶|단백질|콩의성분',
    ('dish-braise','beans'): '콩|대두',
    ('dish-kimchi','starch'): '호화|점성|전분풀',
    ('dish-kimchi','water'): '삼투|소금|수분활성|자유수',
    ('dish-kimchi','ferment'): '젓갈|젖산|유산균|젖산균',
    ('dish-braise','starch'): '호화|점성|전분풀',
    ('dish-braise','heat'): '브레이징|습열|조림',
    ('dish-grill','heat'): '구이|복사|전도|그릴|불고기',
    ('dish-grill','fishcook'): '구울|껍질|석쇠|식초',
    ('dish-stir','heat'): '볶|전도|건열',
    ('dish-stir','meat'): '연육|결합조직|근섬유|고기를|육류의연화|연화작용',
    ('dish-namul','red'): '채소|양배추|안토시아닌',
    ('dish-soup','heat'): '시머링|습열|대류|국물',
    ('dish-rice','starch'): '호화|노화|쌀|떡',
    ('dish-porridge','starch'): '호화|점성|쌀|죽',
    ('practice-public','clean'): '물의소독|상수|정수|음용수|소독방법|소독법|물의살균',
}
def fits_original(unit,topic,stem,answer):
    pattern = SOURCE_FILTERS.get((unit,topic))
    return pattern is None or re.search(pattern, compact(stem+' '+answer))


def suitable(unit,row):
    group,no,topic,s,a=row
    if unit in ('dish-soup','dish-jeon') and topic=='egg':
        return group==unit or '응고' in a+s or '달걀찜' in s or (group=='practice-protein' and no==3)
    if unit=='practice-protein' and topic=='freeze':
        return '고기' in s or '육' in s or '해동' in s
    if unit in ('dish-kimchi','dish-braise','dish-porridge') and topic=='starch':
        return not re.search('노화|호정화|빵|굳|건열|딱딱|떡',s+a)
    if unit=='dish-kimchi'  and topic=='water':
        return group=='practice-storage' and no in (6,7,8,9,10,19)
    if unit=='dish-raw' and topic=='ill':
        return group in ('practice-sanitation','hygiene') and no in (2,6,7,9,10)
    if unit=='dish-namul' and topic=='brown':
        return group in ('practice-plants','ingredients')
    if unit in ('dish-grill','dish-stir') and topic=='brown':
        return group in (unit,'cooking','extra')
    return True


if __name__=='__main__':
    selection,counts=build(Path(sys.argv[1]))
    print(f'{len(selection)} units, {sum(map(len,selection.values()))} slots, {len(counts)} measured concepts')
