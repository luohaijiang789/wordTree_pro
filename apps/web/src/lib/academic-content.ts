import 'server-only';
import { createHash } from 'node:crypto';
import bundle from '../../../../data/editorial/concepts/courses-v1.json';
import review from '../../../../data/editorial/concepts/courses-v1.review.json';
import catalogReview from '../../../../data/editorial/concepts/catalog-v1.review.json';
function canonical(value: unknown): string {
 if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
 if(value&&typeof value==='object')return `{${Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
 return JSON.stringify(value);
}
if(catalogReview.status!=='approved-for-project-publication' || catalogReview.method!=='existing-published-academic-catalog' || catalogReview.bundle_sha256!==review.bundle_sha256 || review.method!=='project-source-check' || !Object.values(review.checks).every(v=>v===true) || createHash('sha256').update(canonical(bundle)).digest('hex')!==catalogReview.canonical_sha256) throw Error('Academic catalog source review mismatch');
export function academicDirectory({q='',collection,page=1}:{q?:string;collection?:string;page?:number}) {
 const query=q.toLocaleLowerCase();
 const courses=bundle.groups.filter(g=>(!collection||g.collection_id===collection)&&(!query||[g.title,g.slug,g.diagram.focus,...g.senses.flatMap(s=>[s.word,s.definition_zh])].some(v=>v?.toLocaleLowerCase().includes(query))));
 const items=courses.slice((page-1)*12,page*12).map(g=>({id:`${g.collection_id}/${g.slug}/v${g.version}`,collection_id:g.collection_id,slug:g.slug,title:g.title,word_count:g.senses.length,focus:g.diagram.focus||g.title,preview_words:g.senses.slice(0,4).map(s=>s.word),learning_goal:g.learning_goal,concept_kind:g.diagram.guide.kind,concept_questions:g.diagram.guide.questions.length}));
 return {items,total:courses.length,page_size:12,page};
}
