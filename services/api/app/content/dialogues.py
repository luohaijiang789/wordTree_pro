"""Offline contract for reviewed daily conversation courses, separate from lexicon senses."""
from pathlib import Path
from typing import Literal
import hashlib
import json
import re
from pydantic import Field, HttpUrl, model_validator
from app.content.editorial import StrictModel

ID = r'^[a-z][a-z0-9-]{0,49}$'
class Bilingual(StrictModel):
    en: str = Field(min_length=1, max_length=1400)
    zh: str = Field(min_length=1, max_length=1400)
class Choice(Bilingual):
    id: str = Field(pattern=ID)
class Slot(StrictModel):
    id: str = Field(pattern=ID)
    label: str = Field(min_length=1, max_length=60)
    options: list[Choice] = Field(min_length=2, max_length=4)
class Role(StrictModel):
    id: str = Field(pattern=ID)
    label: Bilingual
    goal: str = Field(min_length=1, max_length=300)
    transfer: Bilingual
    model: Bilingual
    checks: list[str] = Field(min_length=2, max_length=4)
class Turn(StrictModel):
    id: str = Field(pattern=ID)
    role: str
    line: Bilingual
    stage: Bilingual | None = None
    intent: str = Field(min_length=1, max_length=200)
    hint: str = Field(min_length=1, max_length=300)
    checks: list[str] = Field(min_length=1, max_length=3)
    alternatives: list[Bilingual] = Field(default_factory=list, max_length=2)
class ResponseOption(StrictModel):
    id: str = Field(pattern=ID)
    text: Bilingual
    feedback: str = Field(min_length=1, max_length=500)
class CommunicationCheck(StrictModel):
    prompt: Bilingual
    options: list[ResponseOption] = Field(min_length=3, max_length=3)
    answer: str
class DialoguePath(StrictModel):
    id: str = Field(pattern=ID)
    title: str
    situation: Bilingual
    outcome: str = Field(min_length=1, max_length=300)
    turns: list[Turn] = Field(min_length=8, max_length=12)
    check: CommunicationCheck
class Phrase(StrictModel):
    expression: Bilingual
    use: str = Field(min_length=1, max_length=300)
class DailyCourse(StrictModel):
    id: str = Field(pattern=ID)
    version: int = Field(ge=1)
    category: str = Field(pattern=ID)
    title: str
    icon: Literal['users','coffee','utensils','shopping','map','train','hotel','calendar','phone','message','briefcase','help']
    goal: str = Field(min_length=1, max_length=300)
    context: Bilingual
    roles: list[Role] = Field(min_length=2, max_length=2)
    slots: list[Slot] = Field(min_length=1, max_length=3)
    paths: list[DialoguePath] = Field(min_length=2, max_length=3)
    phrases: list[Phrase] = Field(min_length=4, max_length=6)
    notes: list[str] = Field(min_length=2, max_length=4)
    evidence: list[HttpUrl] = Field(min_length=1, max_length=8)

    @model_validator(mode='after')
    def references(self):
        def unique(items, label):
            ids = [item.id for item in items]
            if len(ids) != len(set(ids)): raise ValueError('Duplicate '+label)
        unique(self.roles, 'roles'); unique(self.slots, 'slots'); unique(self.paths, 'paths')
        roles = {role.id for role in self.roles}
        slots = {slot.id for slot in self.slots}
        used = set()
        for slot in self.slots:
            unique(slot.options, 'slot options')
            if len({option.en.casefold() for option in slot.options}) != len(slot.options): raise ValueError('Duplicate slot text')
        for path in self.paths:
            unique(path.turns, 'turn IDs'); unique(path.check.options, 'response options')
            if path.check.answer not in {option.id for option in path.check.options}: raise ValueError('Missing response answer')
            if len({option.text.en.casefold() for option in path.check.options}) != len(path.check.options): raise ValueError('Duplicate response text')
            if any(turn.role not in roles for turn in path.turns): raise ValueError('Unknown dialogue role')
            if any(a.role == b.role for a,b in zip(path.turns,path.turns[1:])): raise ValueError('Two-role exchanges must alternate')
            if any(sum(turn.role == role for turn in path.turns) < 3 for role in roles): raise ValueError('Each role needs a complete practice sequence')
        def walk(value):
            if isinstance(value,str):
                refs = set(re.findall(r'\{([a-z][a-z0-9-]*)\}',value))
                if not refs <= slots: raise ValueError('Unknown substitution slot')
                used.update(refs)
                if re.search(r'[{}]', re.sub(r'\{[a-z][a-z0-9-]*\}', '', value)): raise ValueError('Invalid substitution syntax')
            elif isinstance(value,dict):
                for child in value.values(): walk(child)
            elif isinstance(value,list):
                for child in value:walk(child)
        walk(self.model_dump(mode='json'))
        if used != slots: raise ValueError('Unused substitution slot')
        if any(url.scheme != 'https' for url in self.evidence):raise ValueError('Course evidence must use HTTPS')
        return self
class Category(StrictModel):
    id: str = Field(pattern=ID)
    title: str
class Coverage(StrictModel):
    title: str
    status: Literal['ready','planned']
    course_ids: list[str]
    detail: str
class DailyPack(StrictModel):
    schema_version: Literal[1]
    id: str = Field(pattern=ID)
    version: int = Field(ge=1)
    author: str
    license: Literal['LicenseRef-WordTree-Original']
    categories: list[Category] = Field(min_length=1)
    courses: list[DailyCourse] = Field(min_length=1, max_length=40)
    coverage: list[Coverage] = Field(min_length=1, max_length=30)
    learning_route: list[str] = Field(min_length=3, max_length=6)
    disclosure: str
    @model_validator(mode='after')
    def inventory(self):
        ids = [course.id for course in self.courses]
        categories = [category.id for category in self.categories]
        if len(ids)!=len(set(ids)) or len(categories)!=len(set(categories)):raise ValueError('Duplicate course/category identity')
        if any(course.category not in categories for course in self.courses):raise ValueError('Unknown course category')
        covered=set()
        for item in self.coverage:
            if not set(item.course_ids)<=set(ids):raise ValueError('Coverage points to missing course')
            if item.status=='ready' and not item.course_ids:raise ValueError('Ready coverage needs real courses')
            if item.status=='planned' and item.course_ids:raise ValueError('Planned coverage must not pretend to be published')
            covered.update(item.course_ids)
        if covered!=set(ids):raise ValueError('Coverage omits published course')
        return self

def canonical_digest(value):
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def checked_daily_pack(bundle_path: Path, review_path: Path):
    value=json.loads(bundle_path.read_text());pack=DailyPack.model_validate(value);review=json.loads(review_path.read_text())
    if review.get('bundle_sha256')!=hashlib.sha256(bundle_path.read_bytes()).hexdigest() or review.get('canonical_sha256')!=canonical_digest(value):raise ValueError('Daily review hash mismatch')
    if review.get('method')!='project-source-check' or review.get('status')!='approved-for-project-publication' or not review.get('reviewer_ref'):raise ValueError('Missing daily publication review')
    required={'natural_dialogue','bilingual_meaning','role_tasks','slot_combinations','pragmatic_feedback','provenance'}
    if set(review.get('checks',{}))!=required or not all(value is True for value in review['checks'].values()):raise ValueError('Incomplete daily review')
    urls={str(url) for course in pack.courses for url in course.evidence}
    if not urls<=set(review.get('source_urls',[])):raise ValueError('Daily source coverage missing')
    if sorted(review.get('course_keys',[]))!=sorted(f'{c.id}/v{c.version}' for c in pack.courses):raise ValueError('Daily review scope mismatch')
    return pack,review
