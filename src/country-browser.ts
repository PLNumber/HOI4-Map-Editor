import {countryListKind,countryListMatches,popularityTotal,countryReviewRows} from './studio-country-model.ts';
import {showStudioError} from './studio-components.ts';
import {editorLayout,referenceSearch,formActions} from './studio-components.ts';
import {guardStudioOptions} from './studio-ui.ts';
import {editorTabs,studioDialog} from './studio-ui.ts';
import {canExportRename,type NativeRenamePreview} from './country-rename.ts';
import {validRenameTag,renamePreflight} from './country-lifecycle.ts';
import {DEPENDENCY_KINDS,dependencyRows,dependencyIncomplete,type DependencyKind,type DependencyReport} from './country-dependency-report.ts';
import {validateCountryCreate,validateCreationPolitics,validateTerritoryIds,validatePoliticalIds,validateCountrySettings,DEFAULT_COUNTRY_SETTINGS,TEMPLATE_SETTING_FIELDS,inheritTemplateSettings,landOobCandidates,type CountryCreate} from './country-create.ts';
import {readCatalogSources,combineCatalogScan} from './source-catalog-scan.ts';
import {editableReferenceId,scanReferenceCatalog,referenceCatalog,initialReferences,oobCatalog,isOob,type RefKind,type RefChange} from './country-initial-refs.ts';
import {popularityEntries} from './country-popularity.ts';
import {INITIAL_FIELDS,POLITICS_FIELDS,ideologyCatalog,countryHistoryDates,politicsValue,validPolitics,type PoliticsField,type PoliticsChange} from './country-politics.ts';
import {countryTerritoryPanel,type TerritoryRow} from './country-territory-panel.ts';
import type {TerritoryAction} from './country-territory.ts';
import {countryFlagPanel} from './country-flag-panel.ts';
import {newCountryFlagPreview} from './entity-flag-preview.ts';
import {decodeFlagTga} from './country-flags.ts';
import type {FlagSet} from './country-flags.ts';
import {CULTURE_FIELDS,cultureCatalog,type CultureCatalog,type CultureField,type CultureChange} from './country-culture-edit.ts';
import {countryNameLanguage,countryNameSlots,NAME_LANGUAGES,type CountryNameEdit} from './country-name-edit.ts';
import type {CountryVariant} from './display-localisation.ts';
import {COLOR_PATH,countryColor,type ColorField} from './country-color-edit.ts';
import {countryCatalog,countryScalar,type CountryEntry} from './country-catalog.ts';
type Options={draftCharacterSource:()=>string;draftIdeologies:()=>readonly string[];paths:()=>readonly string[];read:(path:string)=>Promise<string>;name:(tag:string)=>string;variants:(tag:string)=>CountryVariant[];label:(text:string)=>string;editable:()=>boolean;applyCapital:(entry:CountryEntry,raw:string,state:number)=>void;applyColor:(entry:CountryEntry,raw:string,field:ColorField,value:string)=>void;nameEdits:()=>readonly CountryNameEdit[];applyName:(entry:CountryEntry,edit:CountryNameEdit)=>void;readOriginal:(path:string)=>Promise<string>;applyCulture:(entry:CountryEntry,raw:string,change:CultureChange,catalog:CultureCatalog)=>void;listFlags:(tag:string)=>Promise<string[]>;flagInventory:(tag:string)=>Promise<{sets:import('./asset-variants.ts').FlagVariantSet[];partial:boolean}>;readFlagImage:(path:string)=>Promise<Uint8Array>;readFlags:(tag:string,stem:string)=>Promise<number[][]>;flagDraft:(stem:string)=>FlagSet|undefined;applyFlag:(tag:string,stem:string,original:number[][],current:number[][],modified:number[][])=>void;restoreFlag:(stem:string)=>void;territoryRows:()=>TerritoryRow[];territorySelected:()=>number[];setTerritorySelected:(ids:number[])=>void;applyTerritory:(tag:string,ids:readonly number[],action:TerritoryAction)=>number;applyPolitics:(entry:CountryEntry,raw:string,change:PoliticsChange,ideologies:ReadonlySet<string>)=>void;applyReference:(entry:CountryEntry,raw:string,change:RefChange,catalog:ReadonlyMap<string,string>)=>void;createCountry:(input:CountryCreate,previousTag?:string)=>Promise<void>;canCreate:()=>boolean;createdCountries:()=>CountryEntry[];createdCountryInput:(tag:string)=>CountryCreate|undefined;canReconfigure:()=>boolean;removeCountryDraft:(tag:string)=>void;scanDependencies:(tag:string)=>Promise<DependencyReport>;canRenameOriginal:()=>boolean;planRename:(oldTag:string,newTag:string,retainedIds:string[])=>Promise<NativeRenamePreview>;exportRename:(oldTag:string,newTag:string,digest:string,retainedIds:string[])=>Promise<string>};
export function mountCountryBrowser(anchor:HTMLElement,options:Options){
 options=guardStudioOptions('countries',options);
 const button=document.createElement('button');button.type='button';button.textContent=options.label('Countries');button.dataset.studioDomain='countries';anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='countries';dialog.style.width='min(940px, 90vw)';dialog.style.maxHeight='85vh';
 const heading=document.createElement('h2');heading.textContent=options.label('Country source browser');
 const status=document.createElement('p');status.setAttribute('role','status');
 const search=document.createElement('input');search.placeholder=options.label('Find country tag or name');search.setAttribute('aria-label',search.placeholder);
 const kindFilter=document.createElement('select');kindFilter.setAttribute('aria-label',options.label('Country type'));for(const [value,title] of [['all','All countries'],['original','Original country'],['draft','Session draft'],['dynamic','Dynamic tag (read-only)'],['unresolved','Unresolved tag registration']]){const o=document.createElement('option');o.value=value;o.textContent=options.label(title);kindFilter.append(o);}const listCount=document.createElement('small');listCount.className='studio-list-count';listCount.setAttribute('aria-live','polite');
 const list=document.createElement('select');list.size=12;list.style.width='100%';list.setAttribute('aria-label',options.label('Countries'));
 const info=document.createElement('pre');info.style.whiteSpace='pre-wrap';const variantsPanel=document.createElement('details');variantsPanel.hidden=true;const variantsHeading=document.createElement('summary');const variantsTable=document.createElement('dl');variantsPanel.append(variantsHeading,variantsTable);const selectionHeading=document.createElement('h3');selectionHeading.className='studio-country-selection';selectionHeading.textContent=options.label('Select a country');const selectionKind=document.createElement('p');selectionKind.className='studio-country-kind';const selectionContext=document.createElement('div');selectionContext.className='studio-country-context';const flagHeader=document.createElement('canvas');flagHeader.width=82;flagHeader.height=52;flagHeader.className='entity-country-flag';flagHeader.hidden=true;selectionContext.prepend(flagHeader);selectionContext.append(selectionHeading,selectionKind);
 function showFlag(bytes:number[]|undefined,origin:'source'|'draft'|'prepared'){flagHeader.hidden=!bytes;const ctx=flagHeader.getContext('2d');ctx?.clearRect(0,0,82,52);if(bytes){try{const img=decodeFlagTga(Uint8Array.from(bytes));ctx?.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),img.width,img.height),0,0);flagHeader.title=options.label(origin==='prepared'?'Preview only':origin==='draft'?'Session draft':'Original image');}catch{flagHeader.hidden=true;}}}const cloneButton=document.createElement('button');cloneButton.type='button';cloneButton.textContent=options.label('Create from selected country');cloneButton.disabled=true;
 const edit=document.createElement('form');edit.hidden=true;
 const label=document.createElement('label');label.textContent=options.label('Capital state ID')+' ';
 const capital=document.createElement('input');capital.type='number';capital.min='1';capital.step='1';capital.required=true;label.append(capital);
 const apply=document.createElement('button');apply.type='submit';apply.textContent=options.label('Apply capital');
 const message=document.createElement('p');message.setAttribute('role','alert');edit.append(label);formActions(edit,[apply]);edit.append(message);
 const colorForm=document.createElement('form');colorForm.hidden=true;
 const colorField=document.createElement('select');colorField.setAttribute('aria-label',options.label('Color field'));
 const picker=document.createElement('input');picker.type='color';picker.setAttribute('aria-label',options.label('Country color'));
 const applyColor=document.createElement('button');applyColor.type='submit';applyColor.textContent=options.label('Apply color');
 const colorMessage=document.createElement('p');colorMessage.setAttribute('role','alert');
 colorForm.append(colorField,picker);formActions(colorForm,[applyColor]);colorForm.append(colorMessage);
 const nameForm=document.createElement('form');nameForm.hidden=true;
 const nameLanguage=document.createElement('select');nameLanguage.setAttribute('aria-label',options.label('Name language'));
 const nameKey=document.createElement('select');nameKey.setAttribute('aria-label',options.label('Localisation key'));
 const nameValue=document.createElement('input');nameValue.type='text';nameValue.required=true;nameValue.maxLength=320;nameValue.setAttribute('aria-label',options.label('Country name'));
 const applyName=document.createElement('button');applyName.type='submit';applyName.textContent=options.label('Apply name');
 const nameMessage=document.createElement('p');nameMessage.setAttribute('role','status');nameForm.append(nameLanguage,nameKey,nameValue);formActions(nameForm,[applyName]);nameForm.append(nameMessage);
 const cultureForm=document.createElement('form');cultureForm.hidden=true;
 const loadCulture=document.createElement('button');loadCulture.type='button';loadCulture.textContent=options.label('Load observed graphical cultures');
 const cultureField=document.createElement('select');cultureField.setAttribute('aria-label',options.label('Culture field'));cultureField.disabled=true;
 const cultureValue=document.createElement('select');cultureValue.setAttribute('aria-label',options.label('Graphical culture'));cultureValue.disabled=true;
 const applyCulture=document.createElement('button');applyCulture.type='submit';applyCulture.textContent=options.label('Apply culture');applyCulture.disabled=true;
 const cultureMessage=document.createElement('p');cultureMessage.setAttribute('role','status');cultureForm.append(loadCulture,cultureField,cultureValue);formActions(cultureForm,[applyCulture]);cultureForm.append(cultureMessage);
 const politicsForm=document.createElement('form');politicsForm.hidden=true;
 const politicsLegend=document.createElement('strong');politicsLegend.textContent=options.label('Initial politics and history');
 const loadIdeologies=document.createElement('button');loadIdeologies.type='button';loadIdeologies.textContent=options.label('Load ideologies');
 const politicsDate=document.createElement('select');politicsDate.setAttribute('aria-label',options.label('History date scope'));
 const politicsField=document.createElement('select');politicsField.setAttribute('aria-label',options.label('Political field'));politicsField.disabled=true;
 const politicsText=document.createElement('input');politicsText.setAttribute('aria-label',options.label('Political value'));politicsText.hidden=true;politicsText.disabled=true;
 const politicsChoice=document.createElement('select');politicsChoice.setAttribute('aria-label',options.label('Political value'));politicsChoice.hidden=true;politicsChoice.disabled=true;
 const popularityBox=document.createElement('div');popularityBox.hidden=true;
 const popularityTotalLabel=document.createElement('p');popularityTotalLabel.setAttribute('role','status');const popularityMeter=document.createElement('progress');popularityMeter.max=100;popularityMeter.setAttribute('aria-label',options.label('Total popularity'));
 const popularityAddRow=document.createElement('div');const popularityChoices=document.createElement('select');popularityChoices.setAttribute('aria-label',options.label('Add ideology to popularity'));const popularityAdd=document.createElement('button');popularityAdd.type='button';popularityAdd.textContent=options.label('Add ideology to popularity');popularityAddRow.append(popularityChoices,popularityAdd);
 let popularityInputs:{key:string;input:HTMLInputElement}[]=[];
 const applyPolitics=document.createElement('button');applyPolitics.type='submit';applyPolitics.textContent=options.label('Apply politics');applyPolitics.disabled=true;
 const politicsMessage=document.createElement('p');politicsMessage.setAttribute('role','status');
 politicsForm.append(politicsLegend,loadIdeologies,politicsDate,politicsField,politicsText,politicsChoice,popularityBox);formActions(politicsForm,[applyPolitics]);politicsForm.append(politicsMessage);
 const refsForm=document.createElement('fieldset');refsForm.hidden=true;
 const refsLegend=document.createElement('legend');refsLegend.textContent=options.label('Initial references');
 const refKind=document.createElement('select');refKind.setAttribute('aria-label',options.label('Reference type'));
 for(const [value,label] of [['set_technology','Technologies'],['add_ideas','Ideas and laws'],['recruit_character','Recruit characters'],['oob','OOB (legacy)'],['set_oob','Land OOB'],['set_naval_oob','Naval OOB'],['set_air_oob','Air OOB']]){const o=document.createElement('option');o.value=value;o.textContent=options.label(label);refKind.append(o);}
 const loadRefs=document.createElement('button');loadRefs.type='button';loadRefs.textContent=options.label('Load definitions');
 const refSearch=document.createElement('input');refSearch.placeholder=options.label('Search reference ID');refSearch.setAttribute('aria-label',refSearch.placeholder);
 const refList=document.createElement('select');refList.size=8;refList.style.width='100%';refList.setAttribute('aria-label',options.label('Available references'));
 const refAdd=document.createElement('button');refAdd.type='button';refAdd.textContent=options.label('Add initial reference');
 const refRemove=document.createElement('button');refRemove.type='button';refRemove.textContent=options.label('Remove initial reference');
 const refNote=document.createElement('p');refNote.setAttribute('role','status');const refDiagnostics=document.createElement('details');refDiagnostics.hidden=true;const refDiagSummary=document.createElement('summary');const refDiagText=document.createElement('pre');refDiagText.style.whiteSpace='pre-wrap';refDiagnostics.append(refDiagSummary,refDiagText);
 const refWarning=document.createElement('p');refWarning.textContent=options.label('Direct references only. Review prerequisites, law conflicts, character ownership, unit compatibility and effect order separately.');
 refsForm.append(refsLegend,refKind,loadRefs,refSearch,refList,refAdd,refRemove,refNote,refDiagnostics,refWarning);
 const creation=document.createElement('fieldset');creation.hidden=true;
 const creationLegend=document.createElement('legend');creationLegend.textContent=options.label('Create country (session draft)');
 const creationForm=document.createElement('form');const creationNote=document.createElement('p');creationNote.setAttribute('role','status');
 function creationInput(text:string,type:string){const label=document.createElement('label');label.style.display='block';label.textContent=options.label(text)+' ';const input=document.createElement('input');input.type=type;input.required=true;label.append(input);creationForm.append(label);return input;}
 const blankButton=document.createElement('button');blankButton.type='button';blankButton.textContent=options.label('Create independent country');blankButton.disabled=true;
 const blankCultures=document.createElement('fieldset');blankCultures.hidden=true;
 const blankLegend=document.createElement('legend');blankLegend.textContent=options.label('Choose observed graphical cultures');
 const blank3=document.createElement('select'),blank2=document.createElement('select');blank3.required=blank2.required=true;
 const blankLabel3=document.createElement('label'),blankLabel2=document.createElement('label');blankLabel3.textContent=options.label('3D graphical culture')+' ';blankLabel2.textContent=options.label('2D graphical culture')+' ';blankLabel3.append(blank3);blankLabel2.append(blank2);
 const blankNote=document.createElement('p');blankNote.setAttribute('role','status');blankCultures.append(blankLegend,blankLabel3,blankLabel2,blankNote);creationForm.append(blankCultures);
 blank3.disabled=blank2.disabled=true;
 const newTag=creationInput('New country tag','text');newTag.maxLength=3;newTag.title=options.label('New tag policy: three uppercase letters/digits, first a letter, D00–D99 reserved');
 const newName=creationInput('Country name','text');newName.maxLength=100;
 const newAdjective=creationInput('Country adjective','text');newAdjective.maxLength=100;
 const newColor=creationInput('Country color','color');newColor.value='#527ca0';
 const newCapital=creationInput('Capital state ID','number');newCapital.min='1';newCapital.step='1';
 const newIdeology=creationInput('Ruling ideology ID','text');newIdeology.maxLength=128;
 const newPopularity=creationInput('Initial ideology popularity (ID=percent, comma separated)','text');newPopularity.required=false;newPopularity.maxLength=32000;newPopularity.placeholder='ideology_a=60, ideology_b=40';
 const newLastElection=creationInput('Last election date (year.month.day, optional)','text');newLastElection.required=false;newLastElection.maxLength=10;newLastElection.placeholder='1936.1.1';
 const loadCreationIdeologies=document.createElement('button');loadCreationIdeologies.type='button';loadCreationIdeologies.textContent=options.label('Load ideology IDs for creation');creationForm.append(loadCreationIdeologies);
 const creationIdeologyNote=document.createElement('p');creationIdeologyNote.setAttribute('role','status');creationForm.append(creationIdeologyNote);
 let creationIdeologies:Set<string>|undefined;
 const ideologyChoices=document.createElement('datalist');ideologyChoices.id='editor-creation-ideologies';newIdeology.setAttribute('list',ideologyChoices.id);creationForm.append(ideologyChoices);
 function showCreationIdeologies(ids:readonly string[]){ideologyChoices.replaceChildren();for(const id of [...new Set(ids)].sort()){const option=document.createElement('option');option.value=id;ideologyChoices.append(option);}}
 loadCreationIdeologies.addEventListener('click',async()=>{const ticket=cloneAssetRequest;loadCreationIdeologies.disabled=true;try{const paths=options.paths().filter(p=>/^common\/ideologies\/[^/\\:]+\.txt$/.test(p));if(!paths.length||paths.length>500||options.paths().some(p=>/^common\/ideologies\/.+\/.+\.txt$/i.test(p)))throw Error('Flat ideology source inventory required');const raws:string[]=[];for(const path of paths){raws.push(await options.readOriginal(path));if(ticket!==cloneAssetRequest||!dialog.open)return;}creationIdeologies=new Set([...ideologyCatalog(raws),...options.draftIdeologies()]);showCreationIdeologies([...creationIdeologies]);if(!creationIdeologies.size)throw Error('No unique ideology groups found');creationIdeologyNote.textContent=[...creationIdeologies].sort().join(', ');}catch(err){if(ticket===cloneAssetRequest)creationIdeologyNote.textContent=String(err);}finally{loadCreationIdeologies.disabled=false;}});
 const newStateIds=creationInput('Territory state IDs (comma separated)','text');newStateIds.required=false;newStateIds.placeholder='12, 13, 14';
 const dormant=creationInput('Register without initial territory','checkbox');dormant.required=false;
 const autoCore=creationInput('Add cores to transferred states','checkbox');autoCore.required=false;autoCore.checked=true;
 const newCoreIds=creationInput('Additional core state IDs (comma separated)','text');newCoreIds.required=false;
 const newClaimIds=creationInput('Claim state IDs (comma separated)','text');newClaimIds.required=false;
 function politicalIds(value:string){const parts=value.trim()?value.split(',').map(s=>s.trim()):[];if(parts.some(s=>!/^\d+$/.test(s)))throw Error('Enter comma-separated state IDs');return validatePoliticalIds(parts.map(Number));}
 function syncDormant(){newStateIds.disabled=dormant.checked;useSelected.disabled=dormant.checked;autoCore.disabled=dormant.checked;}
 dormant.addEventListener('change',syncDormant);
 const useSelected=document.createElement('button');useSelected.type='button';useSelected.textContent=options.label('Use territory selection');creationForm.append(useSelected);
 useSelected.addEventListener('click',()=>{const ids=options.territorySelected();if(!ids.length)return;newStateIds.value=ids.join(', ');if(!ids.includes(Number(newCapital.value)))newCapital.value=String(ids[0]);invalidateReview();});
 function numericField(label:string,min:number,max:number,step:string,value:number){const input=creationInput(label,'number');input.min=String(min);input.max=String(max);input.step=step;input.value=String(value);return input;}
 const newResearch=numericField('Research slots',0,100,'1',2),newConvoys=numericField('Convoys',0,2147483647,'1',0),newStability=numericField('Stability (0–1)',0,1,'any',0.5),newWarSupport=numericField('War support (0–1)',0,1,'any',0.5);
 const newElections=creationInput('Elections allowed','checkbox');newElections.required=false;
 const newFrequency=numericField('Election frequency (months)',1,1200,'1',48);
 const inheritTech=creationInput('Inherit direct starting technologies','checkbox');inheritTech.required=false;
 const ideaLabel=document.createElement('label');ideaLabel.style.display='block';ideaLabel.textContent=options.label('Selected template ideas and laws');
 const inheritIdeas=document.createElement('select');inheritIdeas.multiple=true;inheritIdeas.size=5;inheritIdeas.style.display='block';inheritIdeas.style.width='100%';ideaLabel.append(inheritIdeas);creationForm.append(ideaLabel);referenceSearch(inheritIdeas,options.label);
 const characterLabel=document.createElement('label');characterLabel.style.display='block';characterLabel.textContent=options.label('Clone selected recruited characters');
 const cloneCharacters=document.createElement('select');cloneCharacters.multiple=true;cloneCharacters.size=6;cloneCharacters.style.display='block';cloneCharacters.style.width='100%';characterLabel.append(cloneCharacters);creationForm.append(characterLabel);referenceSearch(cloneCharacters,options.label);
 const characterWarning=document.createElement('p');characterWarning.textContent=options.label('Only simple leader and commander definitions can be cloned. New IDs are generated; existing name, portrait, trait and ideology references remain shared. Advisors, custom roles and scripted effects are rejected.');creationForm.append(characterWarning);
 function populateCloneCharacters(ids:readonly string[],selected:readonly string[]){cloneCharacters.replaceChildren();for(const key of [...new Set([...ids,...selected])]){if(!/^[A-Za-z0-9_]{1,117}$/.test(key))continue;const o=document.createElement('option');o.value=key;o.textContent=key;o.selected=selected.includes(key);cloneCharacters.append(o);}}
 const landOobLabel=document.createElement('label');landOobLabel.style.display='block';landOobLabel.textContent=options.label('Clone land OOB file');
 const cloneOob=document.createElement('select');cloneOob.style.display='block';cloneOob.style.width='100%';landOobLabel.append(cloneOob);creationForm.append(landOobLabel);referenceSearch(cloneOob,options.label);
 const deployOob=creationInput('Relocate all supported land divisions','checkbox');deployOob.required=false;
 const deployProvince=creationInput('Destination land province ID','number');deployProvince.required=false;deployProvince.min='1';deployProvince.max='2147483647';deployProvince.step='1';
 const oobWarning=document.createElement('p');oobWarning.textContent=options.label('Choose a template-tagged source file explicitly. Templates-only mode omits deployment. Relocation requires a land province in the new territory; division names are regenerated and source naming groups removed. Unsupported equipment, naval, air and scripted content cannot be relocated.');creationForm.append(oobWarning);
 function populateCloneOob(template:string,selected:string,destination:number|null){cloneOob.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent=options.label('Do not clone land OOB');cloneOob.append(empty);for(const stem of [...new Set([...landOobCandidates(template,options.paths()),...(selected?[selected]:[])])]){const o=document.createElement('option');o.value=stem;o.textContent=stem;cloneOob.append(o);}cloneOob.value=selected;deployOob.checked=destination!==null;deployProvince.value=destination===null?'':String(destination);syncOob();}
 function syncOob(){deployOob.disabled=!cloneOob.value;deployProvince.disabled=!cloneOob.value||!deployOob.checked;deployProvince.required=!deployProvince.disabled;}
 cloneOob.addEventListener('change',syncOob);deployOob.addEventListener('change',syncOob);
 const flagLabel=document.createElement('label');flagLabel.style.display='block';flagLabel.textContent=options.label('Template flag variant');
 const inheritFlag=document.createElement('select');flagLabel.append(inheritFlag);creationForm.append(flagLabel);referenceSearch(inheritFlag,options.label);
 const loadCloneAssets=document.createElement('button');loadCloneAssets.type='button';loadCloneAssets.textContent=options.label('Load template ideas, characters and flags');creationForm.append(loadCloneAssets);
 const cloneAssetNote=document.createElement('p');cloneAssetNote.setAttribute('role','status');creationForm.append(cloneAssetNote);
 let cloneAssetRequest=0;
 function populateCloneIdeas(ids:readonly string[],selected:readonly string[]){inheritIdeas.replaceChildren();for(const key of [...new Set([...ids,...selected])]){const o=document.createElement('option');o.value=key;o.textContent=key;o.selected=selected.includes(key);inheritIdeas.append(o);}}
 function populateCloneFlags(stems:readonly string[],selected:string){inheritFlag.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent=options.label('Generate placeholder flag');inheritFlag.append(empty);for(const stem of [...new Set([...stems,...(selected?[selected]:[])])]){const o=document.createElement('option');o.value=stem;o.textContent=stem;inheritFlag.append(o);}inheritFlag.value=selected;}
 loadCloneAssets.addEventListener('click',async()=>{
  if(!creationTemplate||creationBusy)return;const id=++cloneAssetRequest,template=editingCreation?options.createdCountryInput(creationTemplate?.tag??'')?.template:creationTemplate.tag;
  if(!template)return;const entry=entries.find(e=>e.tag===template);loadCloneAssets.disabled=true;cloneAssetNote.textContent=options.label('Loading template assets…');
  const selectedIdeas=Array.from(inheritIdeas.selectedOptions,o=>o.value),selectedCharacters=Array.from(cloneCharacters.selectedOptions,o=>o.value),selectedFlag=inheritFlag.value,notes:string[]=[];
  try{if(!entry?.history)throw Error('Missing original template history');const raw=await options.readOriginal(entry.history);if(id!==cloneAssetRequest||!dialog.open)return;try{const ids=initialReferences(raw,'add_ideas');populateCloneIdeas(ids,selectedIdeas);notes.push(options.label('Direct template ideas')+': '+ids.length);}catch(err){notes.push(String(err));}
   try{const ids=initialReferences(raw,'recruit_character');populateCloneCharacters(ids,selectedCharacters);notes.push(options.label('Direct recruitment candidates')+': '+ids.length);}catch(err){notes.push(String(err));}}
  catch(err){notes.push(String(err));}
  try{if(id!==cloneAssetRequest||!dialog.open)return;const stems=await options.listFlags(template);if(id!==cloneAssetRequest||!dialog.open)return;populateCloneFlags(stems,selectedFlag);notes.push(options.label('Template flag variants')+': '+stems.length);}
  catch(err){notes.push(String(err));}
  finally{if(id===cloneAssetRequest){loadCloneAssets.disabled=false;cloneAssetNote.textContent=notes.join('\n');invalidateReview();}}
 });
 const inheritSettings=document.createElement('button');inheritSettings.type='button';inheritSettings.textContent=options.label('Copy supported template settings');creationForm.append(inheritSettings);
 const inheritReport=document.createElement('p');inheritReport.setAttribute('role','status');creationForm.append(inheritReport);
 const cloneWarning=document.createElement('p');cloneWarning.textContent=options.label('Selective inheritance only. Ideas remain shared definitions, not independent copies; check law exclusivity and country-specific conditions. A selected flag is copied into the new base and ruling-ideology flag files. Character cloning is restricted to supported direct recruits. Land OOB cloning is separately restricted. No naval or air OOB, events, focuses, dated or conditional effects are copied.');creationForm.append(cloneWarning);
 let templateHistory:string|undefined;
 function creationSettings(){return validateCountrySettings({researchSlots:Number(newResearch.value),convoys:Number(newConvoys.value),stability:Number(newStability.value),warSupport:Number(newWarSupport.value),elections:newElections.checked,electionFrequency:Number(newFrequency.value)});}
 inheritSettings.addEventListener('click',()=>{
  if(!templateHistory||editingCreation||creationBusy)return;
  try{const values=Object.fromEntries([...Object.values(TEMPLATE_SETTING_FIELDS),'ruling_party' as const].map(field=>[field,politicsValue(templateHistory!,field)]));
   const r=inheritTemplateSettings(creationSettings(),values),p=r.settings;
   newResearch.value=String(p.researchSlots);newConvoys.value=String(p.convoys);newStability.value=String(p.stability);newWarSupport.value=String(p.warSupport);newElections.checked=p.elections;newFrequency.value=String(p.electionFrequency);if(r.rulingParty)newIdeology.value=r.rulingParty;
   const popularity=politicsValue(templateHistory,'set_popularities'),last=politicsValue(templateHistory,'last_election');
   if(popularity){try{validateCreationPolitics({ideology:newIdeology.value,popularity} as CountryCreate);newPopularity.value=popularity;}catch{}}
   if(last){const lastElection=last.replace(/^"|"$/g,'');try{validateCreationPolitics({ideology:newIdeology.value,lastElection} as CountryCreate);newLastElection.value=lastElection;}catch{}}
   invalidateReview();inheritReport.textContent=options.label('Copied fields')+': '+(r.copied.join(', ')||'—')+' · '+options.label('Skipped fields')+': '+(r.skipped.join(', ')||'—');
  }catch(err){showStudioError(inheritReport,err);}
 });
 const creationWarning=document.createElement('p');creationWarning.textContent=options.label('Up to 100 new countries per session. An existing declared capital is required. Multiple drafts may add cores and claims to the same state. Only one ownership transfer is allowed per state; another declared capital cannot be transferred. Up to 100 states per list. Starting land OOB cloning requires territory. Placeholder flags and English names are generated.');
 const createButton=document.createElement('button');createButton.type='submit';createButton.textContent=options.label('Create country');const removeDraftButton=document.createElement('button');removeDraftButton.type='button';removeDraftButton.textContent=options.label('Remove new country draft');removeDraftButton.hidden=true;const parent=(...fields:HTMLElement[])=>fields.map(f=>f.parentElement!);
 const review=document.createElement('div');review.className='studio-country-review';const reviewNote=document.createElement('p');reviewNote.setAttribute('role','status');reviewNote.textContent=options.label('Review is a local preview, not native export validation.');const reviewTable=document.createElement('dl');reviewTable.className='studio-country-review-table';review.append(reviewNote,reviewTable);const reviewButton=document.createElement('button');reviewButton.type='button';reviewButton.textContent=options.label('Review country configuration');
 const creationTabs=editorTabs(creationForm,options.label,[
  {key:'identity',label:'Basic information',nodes:[...parent(newTag,newName,newAdjective,newColor),blankCultures]},
  {key:'territory',label:'Territory',nodes:[...parent(dormant,newCapital,newStateIds,autoCore,newCoreIds,newClaimIds),useSelected]},
  {key:'politics',label:'Politics',nodes:[...parent(newIdeology,newPopularity,newLastElection,newStability,newWarSupport,newElections,newFrequency),loadCreationIdeologies,creationIdeologyNote,ideologyChoices]},
  {key:'economy',label:'Research and economy',nodes:parent(newResearch,newConvoys,inheritTech)},
  {key:'ideas',label:'Ideas and laws',nodes:[ideaLabel]},
  {key:'characters',label:'Characters',nodes:[characterLabel,characterWarning]},
  {key:'military',label:'Military deployment',nodes:[landOobLabel,...parent(deployOob,deployProvince),oobWarning]},
  {key:'flags',label:'Flags',nodes:[flagLabel]},
  {key:'inheritance',label:'Template inheritance',nodes:[loadCloneAssets,cloneAssetNote,inheritSettings,inheritReport,cloneWarning]},
  {key:'review',label:'Review',nodes:[review]},
 ]);
 creationForm.append(creationWarning,creationNote);formActions(creationForm,[reviewButton,createButton,removeDraftButton]);creation.append(creationLegend,creationForm);
 let creationTemplate:CountryEntry|undefined,creationBusy=false,editingCreation=false,blankCreation=false;
 function resetCreation(){invalidateReview();cloneButton.disabled=true;newPopularity.value=newLastElection.value='';creationIdeologies=undefined;showCreationIdeologies(options.draftIdeologies());creationIdeologyNote.textContent='';autoCore.checked=true;newCoreIds.value=newClaimIds.value='';dormant.checked=false;syncDormant();blankCreation=false;blankCultures.hidden=true;blank3.disabled=blank2.disabled=true;blank3.replaceChildren();blank2.replaceChildren();blankNote.textContent='';removeDraftButton.hidden=true;creation.hidden=true;creationTemplate=undefined;editingCreation=false;templateHistory=undefined;cloneAssetRequest++;populateCloneIdeas([],[]);populateCloneCharacters([],[]);populateCloneOob('','',null);populateCloneFlags([],'');loadCloneAssets.disabled=false;cloneAssetNote.textContent='';inheritSettings.disabled=true;inheritTech.checked=false;inheritTech.disabled=true;inheritReport.textContent='';newTag.readOnly=false;createButton.textContent=options.label('Create country');if(!creationBusy)creationNote.textContent='';}
 async function loadBlankCultures(saved?:CountryCreate['cultures']){
  const request=++cloneAssetRequest;blankCultures.hidden=false;blank3.disabled=blank2.disabled=true;blank3.replaceChildren();blank2.replaceChildren();blankNote.textContent=options.label('Loading original country definitions…');loadCloneAssets.disabled=true;inheritSettings.disabled=true;inheritTech.disabled=true;
  try{
   const paths=options.paths().filter(p=>/^common\/countries\/[^/\\:\u0000]+\.txt$/i.test(p)&&p.toLowerCase()!==COLOR_PATH.toLowerCase());
   if(!paths.length||paths.length>2000||new Set(paths.map(p=>p.toLowerCase())).size!==paths.length)throw Error('Ambiguous or oversized definition inventory');
   const raws:string[]=[];
   for(let i=0;i<paths.length;i+=12){const batch=await Promise.all(paths.slice(i,i+12).map(p=>options.readOriginal(p)));if(request!==cloneAssetRequest||!dialog.open||!blankCreation)return;raws.push(...batch);}
   const observed=cultureCatalog(raws);
   for(const [select,values,value] of [[blank3,observed.graphical_culture,saved?.graphicalCulture],[blank2,observed.graphical_culture_2d,saved?.graphicalCulture2d]] as const){
    const empty=document.createElement('option');empty.value='';empty.textContent=options.label('Select graphical culture');select.append(empty);
    for(const key of [...values].sort()){const o=document.createElement('option');o.value=key;o.textContent=key;select.append(o);}
    select.value=value&&values.has(value)?value:'';select.disabled=false;
   }
   blankNote.textContent=options.label('Observed identifiers only; asset compatibility requires game validation.');
  }catch(err){if(request===cloneAssetRequest&&blankCreation)showStudioError(blankNote,err);}
 }
 blankButton.addEventListener('click',()=>{
  if(!catalogComplete||!options.canCreate()||creationBusy)return;
  selection++;resetEdit();list.selectedIndex=-1;info.textContent='';source.textContent='';blankCreation=true;creation.hidden=false;createButton.disabled=false;selectionHeading.textContent=options.label('Create independent country');selectionKind.textContent=options.label('Unsaved country configuration');creationTabs.select('identity');
  newTag.value=newName.value=newAdjective.value=newIdeology.value=newCapital.value=newStateIds.value='';newColor.value='#527ca0';
  const settings=DEFAULT_COUNTRY_SETTINGS;newResearch.value=String(settings.researchSlots);newConvoys.value=String(settings.convoys);newStability.value=String(settings.stability);newWarSupport.value=String(settings.warSupport);newElections.checked=settings.elections;newFrequency.value=String(settings.electionFrequency);
  const ids=options.territorySelected();if(ids.length){newCapital.value=String(ids[0]);newStateIds.value=ids.join(', ');}
  void loadBlankCultures();
 });
 removeDraftButton.addEventListener('click',()=>{
  const draft=options.createdCountryInput(creationTemplate?.tag??''),tag=creationTemplate?.tag;
  if(!editingCreation||creationBusy||!draft||!tag||draft.tag!==tag||!options.canReconfigure())return;
  if(!window.confirm(options.label('Remove this new country draft and restore its original territory? Other edits are kept. Undo can restore the country.')+'\n'+tag+' · '+draft.name))return;
  try{options.removeCountryDraft(tag);entries=entries.filter(e=>e.tag!==tag);render();status.textContent=entries.length+' '+options.label('country records')+' · '+options.label('New country draft removed');}
  catch(err){showStudioError(creationNote,err);}
 });
 function readCreationConfiguration(){
   const capital=Number(newCapital.value),parts=newStateIds.value.trim()?newStateIds.value.split(',').map(s=>s.trim()):[];
   if(!dormant.checked&&parts.some(s=>!/^\d+$/.test(s)))throw Error('Enter comma-separated state IDs');
   const stateIds=dormant.checked?[]:validateTerritoryIds(capital,parts.length?parts.map(Number):[capital]);
   const extraCores=politicalIds(newCoreIds.value),claimIds=politicalIds(newClaimIds.value);
   const coreIds=validatePoliticalIds([...new Set([...(autoCore.checked&&!dormant.checked?stateIds:[]),...extraCores])]);
   const settings=creationSettings();
   const existing=editingCreation?options.createdCountryInput(creationTemplate?.tag??''):undefined;
   if(editingCreation&&!existing)throw Error('Stale new country');
   const input:CountryCreate={tag:newTag.value.trim(),name:newName.value.trim(),adjective:newAdjective.value.trim(),color:newColor.value,capital,dormant:dormant.checked,template:blankCreation?'':(existing?.template??creationTemplate!.tag),ideology:newIdeology.value.trim(),stateIds,coreIds,claimIds,settings,inheritTechnologies:inheritTech.checked,inheritIdeas:Array.from(inheritIdeas.selectedOptions,o=>o.value),cloneCharacters:Array.from(cloneCharacters.selectedOptions,o=>o.value)};
   if(newPopularity.value.trim())input.popularity=newPopularity.value.split(',').map(s=>s.trim()).join(',');
   if(newLastElection.value.trim())input.lastElection=newLastElection.value.trim();
   validateCreationPolitics(input,creationIdeologies);
   if(creationIdeologies&&!creationIdeologies.has(input.ideology))throw Error('Unknown ruling ideology');
   if(blankCreation){if(blank3.disabled||blank2.disabled||!blank3.value||!blank2.value)throw Error('Choose both observed graphical cultures');input.cultures={graphicalCulture:blank3.value,graphicalCulture2d:blank2.value};}
   if(cloneOob.value)input.cloneLandOob={stem:cloneOob.value,destination:deployOob.checked?Number(deployProvince.value):null};
   return {input,existing,stateIds,coreIds,claimIds,capital};
 }
 function renderCreationReview(input:CountryCreate,previousTag?:string){reviewTable.replaceChildren();for(const [key,value] of countryReviewRows(input,inheritFlag.value,previousTag)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=options.label(key);dd.textContent=options.label(value);reviewTable.append(dt,dd);}reviewNote.textContent=options.label('Review is a local preview, not native export validation.');}
 function invalidateReview(){reviewTable.replaceChildren();reviewNote.textContent=options.label('Inputs changed. Review country configuration again.');}
 creationForm.addEventListener('input',invalidateReview);creationForm.addEventListener('change',invalidateReview);
 reviewButton.addEventListener('click',()=>{if(creationBusy||creation.hidden)return;if(!creationForm.reportValidity())return;try{const {input,existing}=readCreationConfiguration();const row=options.territoryRows().find(r=>r.id===input.capital);const preview=existing?input:validateCountryCreate(input,entries.map(e=>e.tag),row);renderCreationReview(preview,existing?.tag);creationTabs.select('review');}catch(err){showStudioError(creationNote,err);}});
 creationForm.addEventListener('submit',async ev=>{ev.preventDefault();if((!creationTemplate&&!blankCreation)||creationBusy||!catalogComplete||!(editingCreation?options.canReconfigure():options.canCreate()))return;
  try{const {input,existing,stateIds,coreIds,claimIds,capital}=readCreationConfiguration();
   const selectionAtSubmit=cloneAssetRequest,flagStem=inheritFlag.value;
   creationBusy=true;createButton.disabled=true;loadCloneAssets.disabled=true;creationNote.textContent=options.label('Validating country creation…');
   if(flagStem){const original=existing?.flagTemplate?.stem===flagStem?existing.flagTemplate.original:await options.readFlags(input.template,flagStem);if(selectionAtSubmit!==cloneAssetRequest||!dialog.open)throw Error('Country selection changed');input.flagTemplate={stem:flagStem,original};}
   const rows=options.territoryRows(),row=rows.find(r=>r.id===capital);
   const plan=existing?input:validateCountryCreate(input,entries.map(e=>e.tag),row);
   renderCreationReview(plan,existing?.tag);creationTabs.select('review');if(!window.confirm(options.label(existing?'Reconfigure this new country?':dormant.checked?'Register country without changing state ownership?':'Transfer selected states and create a new country?')+'\n'+plan.tag+' · '+plan.name+'\n'+options.label('Territory states')+': '+stateIds.join(', ')+'\n'+options.label('Core states')+': '+coreIds.join(', ')+'\n'+options.label('Claim states')+': '+claimIds.join(', ')+'\n'+options.label('Capital state ID')+': '+capital))return;
   creationBusy=true;createButton.disabled=true;creationNote.textContent=options.label('Validating country creation…');
   await options.createCountry(plan,existing?.tag);const created=options.createdCountries().find(e=>e.tag===plan.tag);
   if(existing&&created&&existing.tag!==created.tag)entries=entries.filter(e=>e.tag!==existing.tag);
   if(dialog.open&&created&&!entries.some(e=>e.tag===created.tag)){entries.push(created);entries.sort((a,b)=>a.tag.localeCompare(b.tag));search.value='';kindFilter.value='draft';render();list.value=String(entries.indexOf(created));status.textContent=entries.length+' '+options.label('country records')+' · '+options.label('Country created in session');void show();}
   else if(dialog.open){creationNote.textContent=options.label('Country updated in session');kindFilter.value='draft';search.value='';render();if(created){const index=entries.findIndex(e=>e.tag===created.tag);if(index>=0){list.value=String(index);void show();}}}
  }catch(err){showStudioError(creationNote,err);}finally{creationBusy=false;loadCloneAssets.disabled=blankCreation;createButton.disabled=editingCreation?!options.canReconfigure():!options.canCreate();}
 });
 const dependencies=document.createElement('fieldset');dependencies.hidden=true;
 const dependencyLegend=document.createElement('legend');dependencyLegend.textContent=options.label('Country reference audit');
 const dependencyScan=document.createElement('button');dependencyScan.type='button';dependencyScan.textContent=options.label('Scan original source references');
 const dependencyNote=document.createElement('p');dependencyNote.setAttribute('role','status');
 const dependencyWarning=document.createElement('p');dependencyWarning.textContent=options.label('Lexical candidates only, not a semantic dependency graph. Scans original local source, not session drafts; zero matches do not prove safe deletion.');
 const dependencyFilter=document.createElement('select');dependencyFilter.setAttribute('aria-label',options.label('Reference kind'));
 const dependencyLabels:Record<DependencyKind,string>={bare_token:'Exact bare token',quoted_token:'Exact quoted token',identifier_part:'Identifier component',path:'File or directory name'};
 for(const k of ['all',...DEPENDENCY_KINDS] as const){const o=document.createElement('option');o.value=k;o.textContent=options.label(k==='all'?'All reference candidates':dependencyLabels[k]);dependencyFilter.append(o);}
 const dependencyQuery=document.createElement('input');dependencyQuery.placeholder=options.label('Filter file path or token');dependencyQuery.setAttribute('aria-label',dependencyQuery.placeholder);
 const renameLabel=document.createElement('label');renameLabel.textContent=options.label('Proposed replacement tag')+' ';
 const renameTag=document.createElement('input');renameTag.maxLength=3;renameTag.placeholder='XYZ';renameLabel.append(renameTag);
 const renameButton=document.createElement('button');renameButton.type='button';renameButton.textContent=options.label('Audit tag replacement (read-only)');
 const nativeRenameButton=document.createElement('button');nativeRenameButton.type='button';nativeRenameButton.textContent=options.label('Prepare native rename package');
 const nativeRenameExport=document.createElement('button');nativeRenameExport.type='button';nativeRenameExport.textContent=options.label('Export validated rename package');nativeRenameExport.disabled=true;
 const nativeRenameWarning=document.createElement('p');nativeRenameWarning.textContent=options.label('Separate mod from an unchanged original session. Replaces the complete country-history directory; copies renamed flags and patches supported references. Unresolved candidates block export. This is not full semantic or game validation.');
 let nativeRenamePlan:NativeRenamePreview|undefined;
 const reviewBox=document.createElement('fieldset');reviewBox.hidden=true;reviewBox.style.maxHeight='300px';reviewBox.style.overflow='auto';
 const retainedIds=new Set<string>();
 function clearReview(){retainedIds.clear();reviewBox.replaceChildren();reviewBox.hidden=true;}
 function renderReview(plan:NativeRenamePreview){
  const candidates=plan.review_candidates??[];
  retainedIds.clear();for(const c of candidates)if(c.retained)retainedIds.add(c.id);
  reviewBox.replaceChildren();reviewBox.hidden=candidates.length===0;
  if(!candidates.length)return;
  const legend=document.createElement('legend');legend.textContent=options.label('Keep existing script identifiers');
  const note=document.createElement('p');note.textContent=options.label('Select only identifiers you intend to preserve. They may still depend on the old country. Rebuild the plan after changing selections.');reviewBox.append(legend,note);
  for(const c of candidates){
   const label=document.createElement('label');label.style.display='block';label.style.overflowWrap='anywhere';
   const check=document.createElement('input');check.type='checkbox';check.checked=c.retained;
   check.addEventListener('change',()=>{if(check.checked)retainedIds.add(c.id);else retainedIds.delete(c.id);nativeRenamePlan=undefined;renameResult.textContent=options.label('Retention changed; prepare the rename plan again.');syncNativeRename();});
   label.append(check,document.createTextNode(' '+c.path+' · '+c.token+' × '+c.count));reviewBox.append(label);
  }
 }
 function syncNativeRename(){reviewBox.disabled=dependencyBusy;const target=renameTag.value.trim();nativeRenameButton.disabled=dependencyBusy||!catalogComplete||!options.canRenameOriginal()||!dependencyTag||!validRenameTag(target)||target===dependencyTag||entries.some(e=>e.tag===target);nativeRenameExport.disabled=dependencyBusy||!canExportRename(nativeRenamePlan,dependencyTag,target,options.canRenameOriginal(),[...retainedIds]);}
 renameTag.addEventListener('input',()=>{dependencyRequest++;nativeRenamePlan=undefined;clearReview();renameResult.textContent='';syncNativeRename();});
 const renameResult=document.createElement('pre');renameResult.style.whiteSpace='pre-wrap';renameResult.style.maxHeight='300px';renameResult.style.overflow='auto';renameResult.style.overflowWrap='anywhere';
 const dependencyResults=document.createElement('pre');dependencyResults.style.maxHeight='300px';dependencyResults.style.overflow='auto';dependencyResults.style.whiteSpace='pre-wrap';dependencyResults.style.overflowWrap='anywhere';
 let dependencyTag='',dependencyRequest=0,dependencyReport:DependencyReport|undefined,dependencyBusy=false;
 function resetDependencies(){dependencyTabs.select('audit');dependencyRequest++;dependencyTag='';dependencyReport=undefined;dependencies.hidden=true;dependencyQuery.value='';dependencyFilter.value='all';dependencyNote.textContent='';dependencyResults.textContent='';renameResult.textContent='';renameTag.value='';nativeRenamePlan=undefined;clearReview();dependencyScan.disabled=dependencyBusy;renameButton.disabled=dependencyBusy;syncNativeRename();}
 function renderDependencies(){
  const r=dependencyReport;if(!r)return;
  const {rows,matched}=dependencyRows(r,dependencyFilter.value as DependencyKind|'all',dependencyQuery.value);
  dependencyNote.textContent=r.tag+' · '+r.files+' '+options.label('files visited')+' · '+r.text_files+' '+options.label('text files scanned')+' · '+r.total_hits+' '+options.label('reference candidates')+'\n'+DEPENDENCY_KINDS.map(k=>options.label(dependencyLabels[k])+': '+r.counts[k]).join(' · ')+'\n'+options.label('Scanned roots')+': '+r.roots.join(', ')+'\n'+options.label('Missing roots')+': '+(r.missing.join(', ')||'—')+'\n'+(dependencyIncomplete(r)?options.label('Incomplete scan or result list; do not use as proof of safe deletion.')+'\n':'')+options.label('Scan issues')+': '+r.issue_count+'\n'+options.label('Showing retained matches')+': '+rows.length+' / '+matched+' ('+r.hits.length+' / '+r.total_hits+')';
  const lines=rows.map(h=>h.path+(h.line===null?'':':'+h.line+':'+h.column)+' · '+options.label(dependencyLabels[h.kind])+' · '+h.token);
  if(r.issues.length)lines.push('',options.label('Scan issues')+':',...r.issues);
  dependencyResults.textContent=lines.join('\n')||options.label('No retained candidates match this filter');
 }
 dependencyFilter.addEventListener('change',renderDependencies);dependencyQuery.addEventListener('input',renderDependencies);
 dependencyScan.addEventListener('click',async()=>{
  if(!dependencyTag||dependencyBusy)return;const tag=dependencyTag,id=++dependencyRequest;dependencyBusy=true;dependencyScan.disabled=true;renameButton.disabled=true;syncNativeRename();dependencyReport=undefined;dependencyResults.textContent='';dependencyNote.textContent=options.label('Scanning local source files…');
  try{const report=await options.scanDependencies(tag);if(id!==dependencyRequest||!dialog.open||report.tag!==tag)return;dependencyReport=report;renderDependencies();}
  catch(err){if(id===dependencyRequest)showStudioError(dependencyNote,err);}
  finally{dependencyBusy=false;dependencyScan.disabled=false;renameButton.disabled=false;syncNativeRename();}
 });
 renameButton.addEventListener('click',async()=>{
  const source=dependencyTag,target=renameTag.value.trim();
  if(!source||dependencyBusy)return;
  if(!validRenameTag(target)||source===target){renameResult.textContent=options.label('Choose a different valid three-character tag');return;}
  if(entries.some(e=>e.tag===target)){renameResult.textContent=options.label('Target country tag already exists');return;}
  const id=++dependencyRequest;dependencyBusy=true;dependencyScan.disabled=true;renameButton.disabled=true;syncNativeRename();renameResult.textContent=options.label('Scanning both country tags…');
  try{
   const a=await options.scanDependencies(source);if(id!==dependencyRequest||!dialog.open)return;
   const z=await options.scanDependencies(target);if(id!==dependencyRequest||!dialog.open)return;
   if(a.tag!==source||z.tag!==target)throw Error('Mismatched audit result');
   const p=renamePreflight(a,z);
   renameResult.textContent=[source+' → '+target,options.label('Read-only impact estimate; no existing country files are changed.'),options.label('Source candidates')+': '+p.sourceHits,options.label('Target collision candidates')+': '+p.targetHits,options.label('Retained source files')+': '+p.files.length,...(p.incomplete?[options.label('Incomplete audit; review scan issues and limits.')]:[]),...(p.collisionCandidates?[options.label('Target references require manual resolution.')]:[]),...p.files.slice(0,250).map(([path,n])=>path+' · '+n),...(p.files.length>250?[options.label('Only first 250 paths shown')]:[])].join('\n');
   dependencyReport=a;renderDependencies();
  }catch(err){if(id===dependencyRequest)showStudioError(renameResult,err);}
  finally{dependencyBusy=false;dependencyScan.disabled=false;renameButton.disabled=false;syncNativeRename();}
 });
 nativeRenameButton.addEventListener('click',async()=>{
  const old=dependencyTag,target=renameTag.value.trim();if(nativeRenameButton.disabled)return;
  const id=++dependencyRequest;nativeRenamePlan=undefined;dependencyBusy=true;dependencyScan.disabled=true;renameButton.disabled=true;syncNativeRename();renameResult.textContent=options.label('Preparing native rename…');
  try{const plan=await options.planRename(old,target,[...retainedIds]);if(id!==dependencyRequest||!dialog.open)return;
   if(plan.source!==old||plan.target!==target)throw Error('Mismatched native rename plan');
   nativeRenamePlan=plan;renderReview(plan);
   renameResult.textContent=[old+' → '+target,options.label('Package files')+': '+plan.file_count,options.label('Complete country history files')+': '+plan.history_files,options.label('Unresolved blockers')+': '+plan.blocker_count,...plan.blockers,'',options.label('Changed or renamed files'),...plan.files].join('\n');
  }catch(err){if(id===dependencyRequest)showStudioError(renameResult,err);}
  finally{dependencyBusy=false;dependencyScan.disabled=false;renameButton.disabled=false;syncNativeRename();}
 });
 nativeRenameExport.addEventListener('click',async()=>{
  const old=dependencyTag,target=renameTag.value.trim(),p=nativeRenamePlan;
  if(dependencyBusy||!canExportRename(p,old,target,options.canRenameOriginal(),[...retainedIds]))return;
  if(!window.confirm(options.label('Export a separate country rename mod? Original files and current atlas stay unchanged.')+'\n'+old+' → '+target))return;
  const id=++dependencyRequest;dependencyBusy=true;dependencyScan.disabled=true;renameButton.disabled=true;syncNativeRename();
  try{const path=await options.exportRename(old,target,p.digest,[...retainedIds]);if(id===dependencyRequest&&dialog.open){renameResult.textContent=options.label('Rename package exported')+': '+path;nativeRenamePlan=undefined;}}
  catch(err){if(id===dependencyRequest){nativeRenamePlan=undefined;showStudioError(renameResult,err);}}
  finally{dependencyBusy=false;dependencyScan.disabled=false;renameButton.disabled=false;syncNativeRename();}
 });
 dependencies.append(dependencyLegend);const dependencyTabs=editorTabs(dependencies,options.label,[{key:'audit',label:'Reference audit',nodes:[dependencyWarning,dependencyScan,dependencyFilter,dependencyQuery,dependencyNote,dependencyResults]},{key:'rename',label:'Country tag replacement',nodes:[renameLabel,renameButton,nativeRenameWarning,nativeRenameButton,nativeRenameExport,renameResult,reviewBox]}]);
 const source=document.createElement('pre');source.style.maxHeight='32vh';source.style.overflow='auto';source.style.whiteSpace='pre-wrap';
 const close=document.createElement('button');close.type='button';close.textContent=options.label('Close');
 const flags=countryFlagPanel({label:options.label,onPreview:showFlag,list:options.listFlags,inventory:options.flagInventory,ideologyGroups:async()=>{if(ideologies)return [...ideologies];const paths=options.paths().filter(p=>/^common\/ideologies\/[^/\\:]+\.txt$/.test(p));if(!paths.length||paths.length>500||options.paths().some(p=>/^common\/ideologies\/.+\/.+\.txt$/i.test(p)))throw Error('Complete ideology catalog required');const raws:string[]=[];let bytes=0;for(const path of paths){const raw=await options.readOriginal(path);bytes+=raw.length*2;if(bytes>80*1024*1024)throw Error('Ideology catalog too large');raws.push(raw);}return [...new Set([...ideologyCatalog(raws),...options.draftIdeologies()])];},readImage:options.readFlagImage,read:options.readFlags,draft:options.flagDraft,apply:options.applyFlag,restore:options.restoreFlag,editable:()=>catalogComplete&&options.editable()&&!!entries.find(e=>e.tag===inspectedCountryTag&&e.registration==='normal'&&!e.issues.length&&!options.createdCountries().some(d=>d.tag===e.tag))});
 const territory=countryTerritoryPanel({rows:options.territoryRows,selected:options.territorySelected,setSelected:options.setTerritorySelected,apply:options.applyTerritory,editable:()=>catalogComplete&&options.editable(),label:options.label});
 const refBar=document.createElement('div');refBar.className='studio-country-refbar';refBar.setAttribute('role','group');refBar.setAttribute('aria-label',options.label('Reference type'));const refButtonsByKind=new Map<string,HTMLButtonElement>();
 for(const [kind,text] of [['set_technology','Technologies'],['add_ideas','Ideas and laws'],['recruit_character','Recruit characters'],['oob','OOB (legacy)'],['set_oob','Land OOB'],['set_naval_oob','Naval OOB'],['set_air_oob','Air OOB']]){const b=document.createElement('button');b.type='button';b.textContent=options.label(text);b.addEventListener('click',()=>{if(refKind.disabled||refKind.value===kind)return;refKind.value=kind;refKind.dispatchEvent(new Event('change'));syncRefBar();});refBar.append(b);refButtonsByKind.set(kind,b);}
 function syncRefBar(){for(const [kind,b] of refButtonsByKind){b.setAttribute('aria-pressed',String(refKind.value===kind));b.disabled=refKind.disabled&&refKind.value!==kind;}}
 refKind.hidden=true;refsForm.insertBefore(refBar,loadRefs);refKind.addEventListener('change',syncRefBar);syncRefBar();
 studioDialog(dialog);const countryTabs=editorTabs(dialog,options.label,[{key:'overview',label:'Overview',nodes:[variantsPanel,info]},{key:'territory',label:'Territory',nodes:[territory.root]},{key:'capital',label:'Capital',nodes:[edit]},{key:'politics',label:'Politics',nodes:[politicsForm]},{key:'references',label:'Initial references',nodes:[refsForm]},{key:'names',label:'Localisation',nodes:[nameForm]},{key:'color',label:'Color',nodes:[colorForm]},{key:'flags',label:'Flags',nodes:[flags.root]},{key:'culture',label:'Culture',nodes:[cultureForm]},{key:'creation',label:'Create / configure country',nodes:[creation]},{key:'dependencies',label:'Dependencies',nodes:[dependencies]},{key:'source',label:'Raw source',nodes:[source]}]);
 blankButton.addEventListener('click',()=>countryTabs.select('creation'));cloneButton.addEventListener('click',()=>{if(!creationTemplate||creation.hidden||editingCreation||creationBusy)return;countryTabs.select('creation');creationTabs.select('identity');newTag.focus();});
 editorLayout(dialog,options.label,{heading,status,navigation:[blankButton,cloneButton,search,kindFilter,list,listCount],content:[selectionContext,countryTabs.root],close});document.body.append(dialog);
 let entries:CountryEntry[]=[],generation=0,selection=0,catalogComplete=false;
 let selected:{entry:CountryEntry;raw:string}|undefined;
 let selectedColor:{entry:CountryEntry;raw:string}|undefined;
 let nameEntry:CountryEntry|undefined,nameSlots:CountryNameEdit[]=[],nameRequest=0;
 function resetNames(){nameRequest++;nameEntry=undefined;nameSlots=[];nameForm.hidden=true;nameKey.replaceChildren();nameValue.value='';nameMessage.textContent='';}
 function selectName(){const slot=nameSlots[Number(nameKey.value)];nameValue.value=slot?(options.nameEdits().find(e=>e.language===slot.language&&e.key===slot.key)?.value??slot.original):'';applyName.disabled=!slot;nameValue.disabled=!slot;}
 async function loadNames(){
  const e=nameEntry,language=nameLanguage.value,request=++nameRequest;
  nameSlots=[];nameKey.replaceChildren();selectName();nameMessage.textContent='Loading country localisation…';
  if(!e)return;
  const paths=options.paths().filter(p=>countryNameLanguage(p)===language);
  const seen=new Map<string,CountryNameEdit|null>();let failed=false;
  for(const path of paths){
   try{const raw=await options.read(path);for(const slot of countryNameSlots(raw,e.tag,language)){seen.set(slot.key,seen.has(slot.key)?null:{tag:e.tag,language,path,key:slot.key,original:slot.value,value:slot.value});}}
   catch{failed=true;}
   if(request!==nameRequest||!dialog.open)return;
  }
  if(request!==nameRequest)return;
  if(!failed){nameSlots=[...seen.values()].filter((s):s is CountryNameEdit=>s!==null).sort((a,b)=>a.key.localeCompare(b.key));for(const [i,slot] of nameSlots.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=(options.nameEdits().find(e=>e.language===slot.language&&e.key===slot.key)?.value??slot.original)+' · '+slot.key;nameKey.append(o);}}
  nameMessage.textContent=failed?'Country localisation could not be read safely.':nameSlots.length+' editable plain keys; engine precedence not simulated.';
  selectName();
 }
 nameLanguage.addEventListener('change',()=>{void loadNames();});nameKey.addEventListener('change',selectName);
 nameForm.addEventListener('submit',ev=>{ev.preventDefault();const slot=nameSlots[Number(nameKey.value)];if(!nameEntry||!slot||!options.editable()||!catalogComplete)return;try{options.applyName(nameEntry,{...slot,value:nameValue.value});selectName();nameMessage.textContent='Applied to session draft.';}catch(err){nameMessage.textContent=String(err);}});
 let selectedCulture:{entry:CountryEntry;raw:string}|undefined,cultures:CultureCatalog|undefined,cultureRequest=0;
 function resetCulture(){cultureRequest++;selectedCulture=undefined;cultureForm.hidden=true;loadCulture.disabled=false;cultureField.replaceChildren();cultureValue.replaceChildren();cultureField.disabled=true;cultureValue.disabled=true;applyCulture.disabled=true;cultureMessage.textContent='';}
 function selectCulture(){cultureValue.replaceChildren();const selected=selectedCulture,field=cultureField.value as CultureField;if(!selected||!cultures||!CULTURE_FIELDS.includes(field)){applyCulture.disabled=true;return;}
  const current=countryScalar(selected.raw,field).value;
  for(const value of [...cultures[field]].sort()){const o=document.createElement('option');o.value=value;o.textContent=value;cultureValue.append(o);}
  if(current!==null)cultureValue.value=current;cultureValue.disabled=!cultureValue.options.length;applyCulture.disabled=!cultureValue.value;
 }
 function configureCultures(){cultureField.replaceChildren();if(!cultures||!selectedCulture)return;
  for(const field of CULTURE_FIELDS){const slot=countryScalar(selectedCulture.raw,field);if(slot.issue||slot.value===null||!cultures[field].has(slot.value))continue;const o=document.createElement('option');o.value=field;o.textContent=options.label(field==='graphical_culture'?'3D graphical culture':'2D graphical culture');cultureField.append(o);}
  cultureField.disabled=!cultureField.options.length;selectCulture();cultureMessage.textContent='Observed identifiers only; asset compatibility requires game validation.';
 }
 loadCulture.addEventListener('click',async()=>{if(!selectedCulture||!options.editable())return;const request=++cultureRequest;loadCulture.disabled=true;cultureMessage.textContent='Loading original country definitions…';
  const paths=options.paths().filter(p=>/^common\/countries\/[^/\\:\u0000]+\.txt$/.test(p)&&p.toLowerCase()!==COLOR_PATH.toLowerCase());
  if(paths.length>2000||new Set(paths.map(p=>p.toLowerCase())).size!==paths.length){cultureMessage.textContent='Ambiguous or oversized definition inventory.';loadCulture.disabled=false;return;}
  const raws:string[]=[];let failed=false;
  for(let i=0;i<paths.length;i+=12){const batch=await Promise.all(paths.slice(i,i+12).map(p=>options.readOriginal(p).catch(()=>null)));if(request!==cultureRequest||!dialog.open)return;for(const raw of batch){if(raw===null)failed=true;else raws.push(raw);}}
  loadCulture.disabled=false;if(failed){cultureMessage.textContent='Original definitions could not be read safely.';return;}cultures=cultureCatalog(raws);configureCultures();
 });
 cultureField.addEventListener('change',selectCulture);cultureValue.addEventListener('change',()=>{applyCulture.disabled=!cultureValue.value;});
 cultureForm.addEventListener('submit',ev=>{ev.preventDefault();if(!selectedCulture||!cultures||!options.editable()||!catalogComplete)return;try{options.applyCulture(selectedCulture.entry,selectedCulture.raw,{field:cultureField.value as CultureField,value:cultureValue.value},cultures);void show();}catch(err){cultureMessage.textContent=String(err);}});
 let selectedPolitics:{entry:CountryEntry;raw:string}|undefined,ideologies:Set<string>|undefined,politicsRequest=0;
 function resetPolitics(){politicsDate.replaceChildren();politicsDate.disabled=true;popularityBox.hidden=true;popularityBox.replaceChildren();popularityInputs=[];politicsRequest++;selectedPolitics=undefined;politicsForm.hidden=true;loadIdeologies.disabled=false;politicsField.replaceChildren();politicsField.disabled=true;politicsText.hidden=politicsChoice.hidden=true;politicsText.disabled=politicsChoice.disabled=applyPolitics.disabled=true;politicsMessage.textContent='';}
 function readPopularityInputs(){return popularityInputs.map(({key,input})=>key+'='+input.value.trim()).join(',');}
 function updatePopularityTotal(){const total=popularityTotal(popularityInputs.map(({input})=>input.value));popularityTotalLabel.textContent=options.label('Total popularity')+': '+(total===null?'—':String(total/10000)+'%')+' / 100%';popularityMeter.value=total===null?0:Math.min(100,total/10000);popularityMeter.dataset.valid=String(total===1000000);applyPolitics.disabled=total!==1000000;}
 function appendPopularityInput(key:string,value:string){
  const label=document.createElement('label');label.style.display='block';label.textContent=key+' (%) ';const input=document.createElement('input');input.type='text';input.inputMode='decimal';input.value=value;input.maxLength=8;input.setAttribute('aria-label',key+' (%)');input.addEventListener('input',updatePopularityTotal);label.append(input);label.className='studio-popularity-row';popularityBox.insertBefore(label,popularityAddRow);popularityInputs.push({key,input});
 }
 function refreshPopularityChoices(){
  popularityChoices.replaceChildren();const used=new Set(popularityInputs.map(e=>e.key));for(const key of [...(ideologies??[])].sort()){if(used.has(key))continue;const opt=document.createElement('option');opt.value=key;opt.textContent=key;popularityChoices.append(opt);}
  const disabled=!popularityChoices.options.length||popularityInputs.length>=200;popularityAdd.disabled=popularityChoices.disabled=disabled;
 }
 popularityAdd.addEventListener('click',()=>{const key=popularityChoices.value;if(popularityAdd.disabled||!selectedPolitics||!options.editable()||!ideologies?.has(key)||popularityInputs.some(e=>e.key===key)||popularityInputs.length>=200)return;appendPopularityInput(key,'0');refreshPopularityChoices();updatePopularityTotal();});
 function choosePolitics(){
  popularityBox.hidden=true;popularityBox.replaceChildren();popularityInputs=[];
  const field=politicsField.value as PoliticsField,raw=selectedPolitics?.raw;
  politicsText.hidden=politicsChoice.hidden=true;politicsText.disabled=politicsChoice.disabled=applyPolitics.disabled=true;
  if(!raw||!ideologies||!POLITICS_FIELDS.includes(field))return;
  const current=politicsValue(raw,field,politicsDate.value||undefined);if(current===null)return;
  if(field==='set_popularities'){
   popularityBox.append(popularityAddRow,popularityMeter,popularityTotalLabel);for(const {key,value} of popularityEntries(current))appendPopularityInput(key,value);
   refreshPopularityChoices();popularityBox.hidden=false;updatePopularityTotal();return;
  }
  if(field==='ruling_party'||field==='elections_allowed'){politicsChoice.replaceChildren();for(const value of field==='ruling_party'?[...ideologies].sort():['yes','no']){const o=document.createElement('option');o.value=value;o.textContent=value;politicsChoice.append(o);}politicsChoice.value=current;politicsChoice.hidden=false;politicsChoice.disabled=false;}
  else{politicsText.value=current;politicsText.hidden=false;politicsText.disabled=false;politicsText.inputMode=field==='last_election'?'text':'decimal';politicsText.placeholder=field==='last_election'?'YYYY.M.D':'';}
  applyPolitics.disabled=false;
 }
 function configurePolitics(){
  politicsField.replaceChildren();if(!selectedPolitics||!ideologies)return;
  const politicalGroup=document.createElement('optgroup'),initialGroup=document.createElement('optgroup');
  politicalGroup.label=options.label('Initial politics');initialGroup.label=options.label('Initial history values');
  for(const f of POLITICS_FIELDS){const current=politicsValue(selectedPolitics.raw,f,politicsDate.value||undefined);if(current===null||!validPolitics(f,current,ideologies))continue;const o=document.createElement('option');o.value=f;o.textContent=options.label(f);(INITIAL_FIELDS.some(k=>k===f)?initialGroup:politicalGroup).append(o);}
  if(politicalGroup.children.length)politicsField.append(politicalGroup);if(initialGroup.children.length)politicsField.append(initialGroup);
  politicsField.disabled=!politicsField.options.length;choosePolitics();politicsMessage.textContent=options.label('Existing direct fields in the selected date only. Other dates and conditional effects are preserved. Additive effects show deltas, not final totals.');
 }
 loadIdeologies.addEventListener('click',async()=>{
  if(!selectedPolitics||!options.editable())return;const id=++politicsRequest;loadIdeologies.disabled=true;politicsMessage.textContent='Loading ideology definitions…';
  const paths=options.paths().filter(p=>/^common\/ideologies\/[^/\\:]+\.txt$/.test(p));
  try{if(!paths.length||paths.length>500||options.paths().some(p=>/^common\/ideologies\/.+\/.+\.txt$/i.test(p)))throw Error('Flat ideology source inventory required');
   const raws:string[]=[];for(const path of paths){raws.push(await options.readOriginal(path));if(id!==politicsRequest||!dialog.open)return;}
   ideologies=new Set([...ideologyCatalog(raws),...options.draftIdeologies()]);if(!ideologies.size)throw Error('No unique ideology groups found');configurePolitics();
  }catch(err){if(id===politicsRequest)politicsMessage.textContent=String(err);}finally{if(id===politicsRequest)loadIdeologies.disabled=false;}
 });
 politicsDate.addEventListener('change',configurePolitics);
 politicsField.addEventListener('change',choosePolitics);
 politicsForm.addEventListener('submit',ev=>{ev.preventDefault();if(!selectedPolitics||!ideologies||!options.editable()||!catalogComplete)return;
  const field=politicsField.value as PoliticsField,value=field==='set_popularities'?readPopularityInputs():politicsChoice.hidden?politicsText.value.trim():politicsChoice.value;
  try{options.applyPolitics(selectedPolitics.entry,selectedPolitics.raw,{field,value,date:politicsDate.value||undefined},ideologies);void show();}catch(err){politicsMessage.textContent=String(err);}
 });
 let refTarget:{entry:CountryEntry;raw:string}|undefined,refRequest=0,loadedRefs:Map<string,string>|undefined,currentRefs=new Set<string>();
 let refsComplete=false;type RefCatalog={value:Map<string,string>;diagnostics:string[];complete:boolean};const refCatalogs=new Map<RefKind,RefCatalog>();
 function refButtons(){const key=refList.value,ready=!!key&&editableReferenceId(refKind.value as RefKind,key)&&refsComplete&&!!loadedRefs&&!!refTarget&&options.editable();const oob=isOob(refKind.value as RefKind);refAdd.textContent=options.label(oob?'Replace OOB reference':'Add initial reference');refRemove.hidden=oob;refAdd.disabled=!ready||currentRefs.has(key);refRemove.disabled=oob||!ready||!currentRefs.has(key);const reason=key&&!editableReferenceId(refKind.value as RefKind,key)?options.label('Source identity is read only'):'';refAdd.title=reason;refRemove.title=reason;}
 function renderRefs(){refList.replaceChildren();const q=refSearch.value.trim().toLowerCase();if(loadedRefs){const ordered=[...loadedRefs].filter(([key,group])=>!q||(key+' '+group).toLowerCase().includes(q)).sort(([a],[b])=>Number(currentRefs.has(b))-Number(currentRefs.has(a))||a.localeCompare(b));for(const [key,group] of ordered){const o=document.createElement('option');o.value=key;o.textContent=(currentRefs.has(key)?'✓ ':'')+key+' · '+group+(editableReferenceId(refKind.value as RefKind,key)?'':' · '+options.label('Read only'));refList.append(o);}}
  refButtons();}
 function resetRefs(){refKind.disabled=false;syncRefBar();refRequest++;refTarget=undefined;loadedRefs=undefined;refsComplete=false;refDiagnostics.hidden=true;currentRefs.clear();refsForm.hidden=true;refSearch.value='';refList.replaceChildren();loadRefs.disabled=false;refNote.textContent='';refButtons();}
 function useRefs(scan:RefCatalog){if(!refTarget)return;refsComplete=scan.complete;refDiagnostics.hidden=scan.complete;refDiagSummary.textContent=options.label('Source diagnostics')+' ('+scan.diagnostics.length+')';refDiagText.textContent=scan.diagnostics.join('\n');let catalog=scan.value;try{if(options.createdCountryInput(refTarget.entry.tag)){const independent=referenceCatalog([options.draftCharacterSource()],'recruit_character');catalog=new Map([...catalog].filter(([id])=>independent.has(id)));}currentRefs=new Set(initialReferences(refTarget.raw,refKind.value as RefKind));loadedRefs=catalog;refNote.textContent=currentRefs.size+' '+options.label('direct references')+' · '+catalog.size+' '+options.label('known definitions')+(scan.complete?'':' · ⚠ '+options.label('Read only'))+(isOob(refKind.value as RefKind)?' · '+[...currentRefs].join(', '):'');renderRefs();}catch(err){loadedRefs=undefined;refsComplete=false;currentRefs.clear();renderRefs();showStudioError(refNote,err);}}
 refKind.addEventListener('change',()=>{refRequest++;loadedRefs=undefined;refsComplete=false;refDiagnostics.hidden=true;currentRefs.clear();loadRefs.disabled=false;refNote.textContent='';renderRefs();const cached=refCatalogs.get(refKind.value as RefKind);if(cached)useRefs(cached);});
 refSearch.addEventListener('input',renderRefs);refList.addEventListener('change',refButtons);
 loadRefs.addEventListener('click',async()=>{if(!refTarget||!options.editable())return;const id=++refRequest,kind=refKind.value as RefKind,folder=kind==='set_technology'?'common/technologies/':kind==='recruit_character'?'common/characters/':'common/ideas/';
  loadRefs.disabled=true;loadedRefs=undefined;refsComplete=false;refDiagnostics.hidden=true;renderRefs();refNote.textContent=options.label('Loading definitions…');
  try{if(isOob(kind)){const catalog=oobCatalog(options.paths());if(!catalog.size)throw Error('No unique flat OOB filenames');const scan={value:catalog,diagnostics:[],complete:true};refCatalogs.set(kind,scan);useRefs(scan);return;}const paths=options.paths().filter(p=>p.startsWith(folder)&&p.toLowerCase().endsWith('.txt'));if(!paths.length||paths.length>1000||paths.some(p=>p.slice(folder.length).includes('/'))||new Set(paths.map(p=>p.toLowerCase())).size!==paths.length)throw Error('Flat unique definition inventory required');
   const read=await readCatalogSources(paths,path=>options.readOriginal(path),160*1024*1024,()=>id===refRequest&&dialog.open);if(id!==refRequest||!dialog.open)return;
   const sources=kind==='recruit_character'?[...read.value,{path:'<session character drafts>',raw:options.draftCharacterSource()}]:read.value;const scan=combineCatalogScan(read,scanReferenceCatalog(sources,kind));if(scan.complete)refCatalogs.set(kind,scan);else refCatalogs.delete(kind);useRefs(scan);
  }catch(err){if(id===refRequest)showStudioError(refNote,err);}finally{if(id===refRequest)loadRefs.disabled=false;}
 });
 function applyRef(enabled:boolean){if(!refTarget||!loadedRefs||!refsComplete||!options.editable()||!catalogComplete)return;const key=refList.value;if(!editableReferenceId(refKind.value as RefKind,key)||!loadedRefs.has(key)||currentRefs.has(key)===enabled||isOob(refKind.value as RefKind)&&!enabled)return;
  try{options.applyReference(refTarget.entry,refTarget.raw,{kind:refKind.value as RefKind,key,enabled},loadedRefs);void show();}catch(err){showStudioError(refNote,err);}
 }
 refAdd.addEventListener('click',()=>applyRef(true));refRemove.addEventListener('click',()=>applyRef(false));
 let inspectedCountryTag:string|undefined;
 function resetEdit(){variantsPanel.hidden=true;variantsPanel.open=false;variantsTable.replaceChildren();inspectedCountryTag=undefined;resetDependencies();resetCreation();resetRefs();resetPolitics();territory.reset();flags.reset();resetCulture();resetNames();edit.hidden=true;selected=undefined;message.textContent='';colorForm.hidden=true;selectedColor=undefined;colorMessage.textContent='';}
 function render(presentationOnly=false){const q=search.value;const draftTags=new Set(options.createdCountries().map(d=>d.tag));list.replaceChildren();entries.forEach((e,i)=>{const name=options.name(e.tag),variants=options.variants(e.tag);const kind=countryListKind(e.registration,draftTags.has(e.tag));if(!countryListMatches(kind,kindFilter.value,q,e.tag,[name,...variants.flatMap(v=>[v.key,v.value])].join(' ')))return;const o=document.createElement('option');o.value=String(i);o.textContent=(name===e.tag?e.tag+(variants.length?' · '+options.label('Name variants')+' '+variants.length:''):name+' · '+e.tag)+(e.registration==='normal'?'':' · '+options.label(e.registration==='dynamic'?'Dynamic tag (read-only)':'Unresolved tag registration'))+(e.issues.length?' ⚠':'');list.append(o);});listCount.textContent=list.options.length+' / '+entries.length;if(presentationOnly){list.selectedIndex=Array.from(list.options).findIndex(option=>entries[Number(option.value)]?.tag===inspectedCountryTag);return;}info.textContent='';source.textContent='';selectionHeading.textContent=options.label('Select a country');selectionKind.textContent='';selection++;resetEdit();blankButton.disabled=!catalogComplete||!options.canCreate()||creationBusy;}
 async function show(){resetEdit();const index=list.selectedIndex<0?-1:Number(list.value),e=entries[index];if(!e)return;inspectedCountryTag=e.tag;const displayName=options.name(e.tag);selectionHeading.textContent=displayName===e.tag?e.tag:displayName+' · '+e.tag;const variants=options.variants(e.tag);variantsPanel.hidden=!variants.length;variantsPanel.open=displayName===e.tag;variantsHeading.textContent=options.label('Name variants')+' ('+variants.length+')';for(const variant of variants){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=variant.key;dd.textContent=variant.value;dd.title=variant.language;variantsTable.append(dt,dd);}selectionKind.textContent=options.label(options.createdCountries().some(d=>d.tag===e.tag)?'Session draft':e.registration==='normal'?'Original country':'Read-only registration');const request=++selection;const lines=['Tag: '+e.tagPath,'Definition: '+(e.definition??'—'),'History: '+(e.history??'—')];if(e.sharedWith.length)lines.push('Shared definition: '+e.sharedWith.join(', '));lines.push(...e.issues);info.textContent=lines.join('\n');source.textContent='Loading…';
  const colorPromise=options.paths().includes(COLOR_PATH)?options.read(COLOR_PATH).catch(()=>null):Promise.resolve(null);
  const sections=await Promise.all([e.definition,e.history].filter((p):p is string=>p!==null).map(async path=>{try{const raw=await options.read(path);const keys=path===e.history?['capital']:['graphical_culture','graphical_culture_2d'];const summary=keys.map(k=>{const field=countryScalar(raw,k);return k+': '+(field.issue??field.value??'—');});return {path,summary,raw,preview:path+'\n'+raw.slice(0,120000)+(raw.length>120000?'\n[Preview truncated]':'')};}catch(err){return {path,summary:[],raw:null,preview:path+'\n'+String(err)};}}));
  const colorRaw=await colorPromise;
  if(request!==selection||!dialog.open)return;
  if(e.registration!=='normal'){info.textContent=lines.concat(sections.flatMap(s=>s.summary),[options.label(e.registration==='dynamic'?'Dynamic tag (read-only)':'Unresolved tag registration')]).join('\n');source.textContent=sections.map(s=>s.preview).join('\n\n');return;}
  if(colorRaw!==null){const fields=['color','color_ui'] as const;colorField.replaceChildren();for(const field of fields){const value=countryColor(colorRaw,e.tag,field);if(value===null)continue;lines.push(field+': '+value);const opt=document.createElement('option');opt.value=field;opt.textContent=options.label(field==='color'?'Map color':'UI color');colorField.append(opt);}
   if(catalogComplete&&options.editable()&&!e.issues.length&&colorField.options.length){selectedColor={entry:e,raw:colorRaw};picker.value=countryColor(colorRaw,e.tag,colorField.value as ColorField)!;colorForm.hidden=false;}}
  info.textContent=lines.concat(sections.flatMap(s=>s.summary)).join('\n');source.textContent=sections.map(s=>s.preview).join('\n\n');
  if(/^[A-Z0-9]{3}$/.test(e.tag)){dependencyTag=e.tag;dependencies.hidden=false;dependencyScan.disabled=dependencyBusy;renameButton.disabled=dependencyBusy;syncNativeRename();}
  if(options.createdCountries().some(d=>d.tag===e.tag)){
   if(catalogComplete)territory.show(e.tag);
   const draft=options.createdCountryInput(e.tag);if(draft){try{showFlag(newCountryFlagPreview(draft)[0],'draft');}catch{showFlag(undefined,'draft');}}info.textContent+='\n'+options.label('New country draft. Reconfigure below, or use the main Export or Undo controls.');
   if(draft&&options.canReconfigure()){removeDraftButton.hidden=false;editingCreation=true;creationTemplate=e;creation.hidden=false;newTag.value=draft.tag;newTag.readOnly=false;newName.value=draft.name;newAdjective.value=draft.adjective;newColor.value=draft.color;newCapital.value=String(draft.capital);dormant.checked=draft.dormant===true;autoCore.checked=draft.coreIds===undefined&&!dormant.checked;newCoreIds.value=(draft.coreIds??[]).join(', ');newClaimIds.value=(draft.claimIds??[]).join(', ');syncDormant();newStateIds.value=(draft.stateIds??[draft.capital]).join(', ');newIdeology.value=draft.ideology;newPopularity.value=draft.popularity??'';newLastElection.value=draft.lastElection??'';inheritTech.disabled=false;inheritTech.checked=draft.inheritTechnologies===true;populateCloneIdeas(draft.inheritIdeas??[],draft.inheritIdeas??[]);populateCloneCharacters(draft.cloneCharacters??[],draft.cloneCharacters??[]);populateCloneFlags([],draft.flagTemplate?.stem??'');populateCloneOob(draft.template,draft.cloneLandOob?.stem??'',draft.cloneLandOob?.destination??null);const settings=draft.settings??DEFAULT_COUNTRY_SETTINGS;newResearch.value=String(settings.researchSlots);newConvoys.value=String(settings.convoys);newStability.value=String(settings.stability);newWarSupport.value=String(settings.warSupport);newElections.checked=settings.elections;newFrequency.value=String(settings.electionFrequency);createButton.textContent=options.label('Update new country');createButton.disabled=creationBusy;blankCreation=draft.template==='';if(blankCreation)void loadBlankCultures(draft.cultures);}
   const raw=sections.find(s=>s.path===e.history)?.raw;if(catalogComplete&&options.editable()&&!e.issues.length&&typeof raw==='string'){refTarget={entry:e,raw};refKind.value='recruit_character';refKind.disabled=true;syncRefBar();refsForm.hidden=false;const cached=refCatalogs.get('recruit_character');if(cached)useRefs(cached);}
   return;
  }
  if(catalogComplete&&options.editable()&&!e.issues.length){const available=NAME_LANGUAGES.filter(l=>options.paths().some(p=>countryNameLanguage(p)===l));if(available.length){nameEntry=e;nameLanguage.replaceChildren();for(const l of available){const o=document.createElement('option');o.value=l;o.textContent=l;nameLanguage.append(o);}nameForm.hidden=false;void loadNames();}}
  if(catalogComplete&&!e.issues.length)territory.show(e.tag);void flags.show(e.tag);
  if(catalogComplete&&options.canCreate()&&!e.issues.length&&e.definition){creationTemplate=e;creation.hidden=false;cloneButton.disabled=creationBusy;createButton.disabled=creationBusy;newTag.value=newName.value=newAdjective.value=newCapital.value=newStateIds.value=newIdeology.value='';newColor.value='#527ca0';const defaults=DEFAULT_COUNTRY_SETTINGS;newResearch.value=String(defaults.researchSlots);newConvoys.value=String(defaults.convoys);newStability.value=String(defaults.stability);newWarSupport.value=String(defaults.warSupport);newElections.checked=defaults.elections;newFrequency.value=String(defaults.electionFrequency);populateCloneOob(e.tag,'',null);const original=sections.find(s=>s.path===e.history)?.raw;if(typeof original==='string'){templateHistory=original;inheritSettings.disabled=false;try{populateCloneIdeas(initialReferences(original,'add_ideas'),[]);}catch{}try{populateCloneCharacters(initialReferences(original,'recruit_character'),[]);}catch{}try{const tech=initialReferences(original,'set_technology');inheritTech.disabled=false;inheritReport.textContent=options.label('Direct starting technologies')+': '+tech.length;}catch{inheritTech.disabled=true;inheritReport.textContent=options.label('No supported direct technology block');}}const ids=options.territorySelected();if(ids.length){newCapital.value=String(ids[0]);newStateIds.value=ids.join(', ');}}
  const definition=sections.find(s=>s.path===e.definition)?.raw;
  if(catalogComplete&&options.editable()&&!e.issues.length&&e.definition&&typeof definition==='string'&&/^common\/countries\/[^/\\:\u0000]+\.txt$/.test(e.definition)&&e.definition.toLowerCase()!==COLOR_PATH.toLowerCase()){
   cultureForm.hidden=false;
   if(e.sharedWith.length){loadCulture.disabled=true;cultureMessage.textContent='Shared definition: clone and retarget before editing.';}
   else{selectedCulture={entry:e,raw:definition};if(cultures)configureCultures();}
  }
  const raw=sections.find(s=>s.path===e.history)?.raw;if(catalogComplete&&options.editable()&&!e.issues.length&&typeof raw==='string'){selectedPolitics={entry:e,raw};politicsForm.hidden=false;const undated=document.createElement('option');undated.value='';undated.textContent=options.label('Undated initial history');politicsDate.append(undated);try{for(const date of countryHistoryDates(raw)){const o=document.createElement('option');o.value=date;o.textContent=date;politicsDate.append(o);}politicsDate.disabled=false;if(ideologies)configurePolitics();}catch(err){politicsMessage.textContent=String(err);}refTarget={entry:e,raw};refsForm.hidden=false;const cached=refCatalogs.get(refKind.value as RefKind);if(cached)useRefs(cached);}
  if(catalogComplete&&options.editable()&&!e.issues.length&&typeof raw==='string'){const field=countryScalar(raw,'capital');if(!field.issue&&field.value!==null&&/^\d+$/.test(field.value)){selected={entry:e,raw};capital.value=field.value;edit.hidden=false;}}
 }
 edit.addEventListener('submit',ev=>{ev.preventDefault();if(!selected||!catalogComplete||!options.editable())return;try{options.applyCapital(selected.entry,selected.raw,Number(capital.value));void show();}catch(err){message.textContent=String(err);}});
 colorField.addEventListener('change',()=>{if(selectedColor){const value=countryColor(selectedColor.raw,selectedColor.entry.tag,colorField.value as ColorField);if(value)picker.value=value;}});
 colorForm.addEventListener('submit',ev=>{ev.preventDefault();if(!selectedColor||!catalogComplete||!options.editable())return;try{options.applyColor(selectedColor.entry,selectedColor.raw,colorField.value as ColorField,picker.value);void show();}catch(err){colorMessage.textContent=String(err);}});
 search.addEventListener('input',()=>render(true));kindFilter.addEventListener('change',()=>render(true));list.addEventListener('change',()=>{const e=entries[Number(list.value)];const isDraft=!!e&&options.createdCountries().some(d=>d.tag===e.tag);countryTabs.select(isDraft?'creation':'overview');creationTabs.select('identity');void show();});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;selection++;resetEdit();});
 button.addEventListener('click',async()=>{dialog.show();const request=++generation;entries=[];catalogComplete=false;cultures=undefined;ideologies=undefined;refCatalogs.clear();search.value='';kindFilter.value='all';render();status.textContent='Loading country definitions…';const paths=options.paths();if(!paths.length){status.textContent='Local source inventory unavailable. Load vanilla on desktop first.';return;}
  const tagPaths=paths.filter(p=>/^common\/country_tags\/.+\.txt$/i.test(p));const issues:string[]=[];const sources=[];
  for(const path of tagPaths){try{sources.push({path,raw:await options.read(path)});}catch(err){issues.push(path+': '+String(err));}if(request!==generation||!dialog.open)return;}
  const result=countryCatalog(sources,paths);entries=[...result.entries,...options.createdCountries()].sort((a,b)=>a.tag.localeCompare(b.tag));catalogComplete=tagPaths.length>0&&!issues.length&&!result.issues.length;status.textContent=entries.length+' tag records · '+(catalogComplete&&options.editable()?'capital, RGB, plain name and culture editing (session draft)':'read-only')+' · '+[...issues,...result.issues].join('\n');render();
 });
}
