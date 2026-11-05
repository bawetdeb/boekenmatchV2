const fs=require('node:fs');
global.window=global;require('../js/bookProfile.js');
const sample=bookProfile.normalize({id:'schema',title:'Schema',author:'Schema'}).bookProfile;
const cellDefinition={type:'object',required:['value','status','confidence','checkedAt','evidence'],properties:{
  value:{},status:{enum:['unknown','fact','supported','provisional','reviewed']},confidence:{enum:['unknown','low','medium','high']},
  sourceUrl:{type:['string','null']},sourcePath:{type:['string','null']},checkedAt:{type:['string','null']},evidence:{type:['string','null']}}};
cellDefinition.allOf=[{if:{properties:{value:{type:'null'}}},then:{properties:{status:{const:'unknown'}}},else:{properties:{status:{not:{const:'unknown'}}}}}];
const cell=value=>({allOf:[{$ref:'#/$defs/cell'},{properties:{value}}]});
const sections={};
for(const section of ['bibliographic','audience','reading'])sections[section]={type:'object',required:Object.keys(sample[section]),properties:Object.fromEntries(Object.keys(sample[section]).map(key=>[key,{$ref:'#/$defs/cell'}])),additionalProperties:false};
sections.content={type:'object',required:Object.keys(sample.content),properties:{
  interests:{type:'object',additionalProperties:cell({enum:['main','supporting','absent',null]})},
  storyTags:{type:'object',additionalProperties:cell({enum:['main','supporting','absent',null]})},
  themes:{type:'object',additionalProperties:cell({type:['number','null'],minimum:0,maximum:5})},
  realismFantasy:cell({type:['number','null'],minimum:1,maximum:5}),
  sensitiveTopics:cell({type:['array','null'],items:{type:'string'}}),sensitiveTopicsComplete:cell({type:['boolean','null']})},additionalProperties:false};
sections.reading.properties.difficulty=cell({type:['number','null'],minimum:1,maximum:5});
for(const key of ['shortSentences','accessibleVocabulary','shortChapters','clearStoryline','fastStart','briskPace','lowMotivationSuitability'])sections.reading.properties[key]=cell({type:['boolean','null']});
sections.audience.properties.schoolLevels=cell({type:['array','null'],items:{enum:['basis','kader','gt']}});
sections.audience.properties.schoolYears=cell({type:['array','null'],items:{enum:[1,2,3,4]}});
for(const key of ['title','author','isbn','publisher','language','summary','teaser','cover','auraId','auraUrl','location'])sections.bibliographic.properties[key]=cell({type:['string','null']});
for(const key of ['publicationYear','firstPublicationYear'])sections.bibliographic.properties[key]=cell({type:['integer','null'],minimum:1450});
sections.bibliographic.properties.pages=cell({type:['integer','null'],minimum:1});
sections.bibliographic.properties.availability=cell({type:['boolean','null']});
for(const key of ['ageMin','ageMax','experienceAgeMin','experienceAgeMax'])sections.audience.properties[key]=cell({type:['number','null'],minimum:0});
for(const key of ['sentenceComplexity','vocabularyComplexity','speed','eventComplexity'])sections.reading.properties[key]=cell({type:['number','null'],minimum:1,maximum:5});
sections.reading.properties.chapterLength=cell({type:['number','null'],exclusiveMinimum:0});
sections.reading.properties.perspectiveCount=cell({type:['integer','null'],minimum:1});
const schema={$schema:'https://json-schema.org/draft/2020-12/schema',$id:'book-profile.schema.json',title:'BoekenMatch source-aware book profile',
  type:'object',required:['schemaVersion','id','workKey','referenceDate','bibliographic','audience','reading','content','conflicts','legacyClaims'],
  properties:{schemaVersion:{const:2},id:{type:'string'},workKey:{type:'string'},referenceDate:{type:'string'},...sections,conflicts:{type:'array'},legacyClaims:{type:'object'}},$defs:{cell:cellDefinition}};
fs.writeFileSync(require('node:path').resolve(__dirname,'../data/book-profile.schema.json'),JSON.stringify(schema,null,2)+'\n');
