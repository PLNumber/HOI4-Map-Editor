import {boundedLegend} from './map-layer-ui-model';
import {scanPlacementImpact,placementImpactCounts,type PlacementImpactScan,type ImpactPlacementKind} from './province-impact';
import {provinceToolBlocks} from './map-workspace-model';
import {mountMapSourceBrowser} from './map-source-browser';
import {mountSharedScriptBrowser} from './shared-script-browser';
import {replaySharedDrafts,upsertSharedDraft,removeSharedDraft,sharedDraftFromPayload,type SharedScriptDraft} from './shared-script-draft';
import {scanSharedScripts,sharedScriptDomain} from './shared-script-catalog';
import {transportFields,memberFilter} from './studio-map-forms';
import {referenceSearch,showStudioError} from './studio-components';
import {MapInspector,mountMapTools,type InspectorSection} from './studio-map-ui';
import {installStudioValidation} from './studio-components';
import {mountStudioShell} from './studio-ui';
import {scanFocusCatalog} from './focus-catalog';
import {readCatalogSources,scanSourceCatalog,scanCatalogRecords,combineCatalogScan} from './source-catalog-scan';
import {scientistDefinitionIds,type ScientistCatalog} from './character-scientist';
import {cloneUnitGrowth} from './unit-trait-growth';
import {cloneUnitUnlock} from './unit-trait-unlock';
import {mountUnitTraitBrowser} from './unit-trait-browser';
import {parseUnitTraitCatalogFile,effectiveUnitTraits,validateUnitTraits,unitTraitFits,type UnitTraitRecord,type UnitTraitDraft} from './unit-trait-create';
import {stageIdeologyLoc,type IdeologyLocEdit} from './ideology-localisation';
import {stageIdeologyColor,type IdeologyColorEdit} from './ideology-color';
import {stageIdeologyRule,type IdeologyRuleEdit} from './ideology-rules';
import {stageIdeologyModifier,type IdeologyModifierEdit} from './ideology-modifiers';
import {stageIdeologyIconBatch,validateIdeologyIcons,type IdeologyIconDraft,type IdeologyIconTarget,type IdeologyIconChange} from './ideology-icons';
import {stageIdeologyAttribute,type IdeologyAttributeEdit} from './ideology-attributes';
import {stageFactionNames,validateFactionNames,type FactionNameDraft} from './ideology-factions';
import {characterDraftSource,validateCharacterDrafts,cloneCharacterDraft,type CharacterDraft} from './character-create';
import {parseCharacterSource} from './character-catalog';
import {leaderIdeologyTypes,type LeaderIdeologyType} from './character-leader';
import {mountCountryTraitBrowser} from './country-trait-browser';
import {validateCountryTraits,effectiveCountryTraits,type CountryTraitDraft} from './country-trait-create';
import {countryLeaderTraitIds} from './character-advisor';
import {countryTraitFrames} from './country-trait-images';
import {validateCharacterRuntime,validateRuntimeInitialAssignments} from './character-runtime';
import {stageOriginalCharacter,stageOriginalPortraitBatch,validateOriginalCharacterDrafts,originalTraitRole,originalTraitIds,originalPoliticalRole,originalPoliticalAdd,type OriginalCharacterDraft,type OriginalCharacterChange} from './character-original-edit';
import {advisorSlotCatalog,type AdvisorSlotRecord} from './character-advisor';
import {planAdvisorCategory,type AdvisorCategoryDraft,type IdeaTagSource} from './advisor-category-create';
import {mountAdvisorCategoryEditor} from './advisor-category-browser';
import {mountFocusBrowser} from './focus-browser';
import {mountIdeaBrowser} from './idea-browser';
import {mountCharacterBrowser} from './character-browser';
import {mountIdeologyBrowser} from './ideology-browser';
import {validateIdeologyDrafts,type IdeologyDraft,type IdeologyTypeExtension,sourceIdeologyIds} from './ideology-create';
import {countryRegistry,dependentStateIds} from './content-registry';
import {validateCountryBatch,composeCountryStates} from './country-batch';
import type {NativeRenamePreview} from './country-rename';
import {draftTagTransition} from './country-lifecycle';
import {draftTerritoryChanges} from './country-draft-removal';
import type {DependencyReport} from './country-dependency-report';
import {validateCountryCreate,validateCreationTexts,creationPaths,creationStateEdits,creationTransfers,validateTerritoryIds,validatePoliticalIds,validateCountrySettings,DEFAULT_COUNTRY_SETTINGS,type CountryCreate,type CountryCreatePlan,type CountryCreateRequest} from './country-create';
import {patchInitialReferences,referenceDraft,isOob,validateIndependentRecruitments,validateGeneratedRecruitmentBaseline,type RefDraft,type RefChange} from './country-initial-refs';
import {popularityEntries} from './country-popularity';
import {patchPolitics,politicsDraft,politicsValue,politicsIdeologyReferences,type PoliticsDraft,type PoliticsChange} from './country-politics';
import {planTerritory,type TerritoryAction} from './country-territory';
import type {TerritoryRow} from './country-territory-panel';
import {flagDraft,sameFlagBytes,type FlagSet} from './country-flags';
import {cultureDraft,type CultureDraft,type CultureChange,type CultureCatalog} from './country-culture-edit';
import {countryNameDraft,type CountryNameEdit} from './country-name-edit';
import {displayCountryFile,literalDisplayNames,countryVariants,entityDisplayFile,emptyEntityDisplayCatalog,type EntityDisplayDomain,type DisplayLanguage} from './display-localisation';
import {COLOR_PATH,countryColor,colorDraft,type ColorDraft,type ColorField} from './country-color-edit';
import {capitalDraft,type CountryCapitalChange} from './country-capital-draft';
import type {CountryEntry} from './country-catalog';
import {mountFlagBrowser} from './flag-browser';
import {mountCountryBrowser} from './country-browser';
import { exactGrid, auditRivers, type RiverAudit, type Grid } from './spatial-audit';
import { paintBoundary,pixelAt,rasterChanges,validateRasterDraft,validateRasterConnectivity,firstBoundary,type RasterDraft } from './province-raster-edit';
import {effectiveGrid,rebuildRasterGeometry,type Geometry} from './raster-geometry';
import {rectangleFromPoints,validateSplitRectangle,validateSplitPlan,appendProvinceMember,splitBatchDraft,splitPayload,splitTransition,commitSplitSequence,type SplitPlan,type SplitRect} from './province-create';
import {mergeDraft,removeProvinceMember,type MergePlan} from './province-merge';
import {regionNavalTerrain,patchRegionTerrain,regionNameKey} from './region-edit';
import {regionMembers,newRegion,regionTopology,regionFields,patchSeaFields,readRegion} from './region-topology';
import {weatherSlots,patchWeather,type WeatherEdit} from './region-weather-edit';
import { riverTiles, elevationStats, elevationColor, ELEVATION_BINS, type Elevation } from './environment-data';
import { ENV_LAYERS,decodeEnvironment,environmentPixel,environmentChanges,effectiveEnvironment,validateEnvironmentDraft,paintEnvironmentStroke,paintEnvironmentRect,sameEnvironmentDraft,type EnvironmentLayer,type EnvironmentBase,type EnvironmentDraft,type PixelPoint } from './environment-edit';
import { tr, staticTranslator, nameWithFallback, type Language } from './atlas-i18n';
import { weather, WEATHER_KEYS, type Weather } from './weather-data';
import { facilities, facilityMarkers, seaLinkPath } from './facility-model';
import { distribution, distributionColor, MISSING_COLOR, UNRESOLVED_COLOR, ZERO_COLOR } from './metric-distribution';
import { factoryCounts, factoryLabel, capitalDefinition, parsePlacements, capitalMarkers, type Capital, type Placement, type Label } from './map-details';
import { representative, transportModel, type Point, type Marker } from './transport-model';
import {PLACEMENT_PATHS,placementRows,validatePlacementRow,patchPlacementRow,ambientObjects,patchAmbient,cityGroups,patchCityDensity,type PlacementPath,type PlacementContext,type PlacementChange} from './placement-edit';
import { TransportOverlay, OVERLAY_LAYERS, type OverlayLayer } from './transport-overlay';
import { TRANSPORT_PATHS,patchTransportRow,patchTransportRule,transportRules,validateTransportRow,validateRuleRemoval,type TransportPath,type TransportChange,type TransportContext } from './transport-edit';
import { parseRailways, parseSupply, parseAdjacencies, names, definitions, catalogSpec, railIndex, type Inventory, type Rail, type Supply, type Definition, type Adjacency } from './vanilla-sources';
import { directFields } from './state-edit';
import { SessionJournal,prepareReplacements,type EditReplacement } from './edit-transaction';
import { provincePropertyCatalog,continentNames,validateProvinceProperties,changedDefinitions,type ProvinceProperties } from './province-definition-edit';
import { transferProvince,splitState,mergeStates,requireHighestState,topologyChanges } from './state-transfer';
import { historyDate,historySlots,patchStateHistory,type HistoryChange } from './state-history-edit';
import { victoryPointSlot,patchVictoryPoint } from './victory-point-edit';
import { countryTags, politicalSlots, patchStatePolitics, type TagSource, type PoliticalChange } from './state-politics-edit';
import { GAME_LANGUAGES, LANGUAGE_NAMES, stateNameLanguage, victoryNameLanguage, regionNameLanguage, parseStateNames, updateNames, validStateName, stateNameKey, nameEntries, type GameLanguage, type NameCatalog, type NameOverrides } from './state-localisation';
import { baseSlots, patchBaseStateBatch, type BaseChange } from './state-base-edit';
import { resourceKeys, resourceSlots, patchStateResources, type ResourceChange } from './state-resource-edit';
import { stateBuildingCatalog, stateBuildingSlots, patchStateBuildings, type BuildingChange } from './state-building-edit';
import { provinceBuildingCatalog, provinceBuildingSlots, patchProvinceBuildings, type ProvinceBuildingChange } from './province-building-edit';
import { stateCategories, propertySlots, patchStateProperties, type PropertyChange } from './state-category-edit';
import { stateData, metricValue, type MetricKind, type Values } from './state-data';
import { adjacentPalette, sourceLabel } from './map-palette';
import { batchFillPaths, containsExactPath } from './svg-batches';
import { GpuMap } from './gpu-map';
import { segments } from './vector-mesh';
import { invoke, isTauri } from '@tauri-apps/api/core';
import {mountCheckpointBrowser} from './checkpoint-browser';
import {mountExportBrowser} from './export-browser';
import {gfxDraftFromPayload,validateGfxDraft,validateGfxDrafts,upsertGfxDraft,type GfxDraft,type GfxRequest} from './gfx-draft';
import {mountAssetBrowser} from './asset-browser';
import {assertGfxRemovable} from './content-gfx-links';
import {contentDraftFromPayload,validateContentDrafts,stageContentChange,type ContentDraft,type ContentChange} from './content-draft';
import {entityAssetLoader} from './entity-image-preview';
import {checkpointSummary} from './checkpoint-preview';
import {planMapRestore,planEnvironmentRestore,planRasterRestore} from './checkpoint-restore';
import {planTopologyCheckpoint} from './checkpoint-topology';
import {provinceIdentityCheckpoint,provinceIdentityMembership,provinceSplitCheckpoint} from './checkpoint-province';
import {planCountryCheckpoint,type CountryRestorePlan} from './checkpoint-country';
import {planNewCountryCheckpoint} from './checkpoint-new-country';
import {ideologyCheckpoint,validateIdeologyCheckpoint,type IdeologyRestorePlan} from './checkpoint-ideology';
import {characterCheckpoint,validateCharacterCheckpointSources,type CharacterRestorePlan} from './checkpoint-character';
import {traitCheckpoint,validateTraitCheckpoint,type TraitRestorePlan} from './checkpoint-traits';
import {compositeCheckpoint,checkpointCountryTags} from './checkpoint-composite';
import {verifyCheckpointRoundTrip} from './checkpoint-integrity';
import {conditionFocusIds} from './character-advisor-rules';
import { classifyBorder } from './boundaries';
import { ORDER, bit, activeLayer, bounds, intersects, tileBounds, splitSegments, visibleBox, paddedTiles, projection, zoomView, stitchSegments, type Box, type Layer } from './render-geometry';
// Single-bundle vanilla atlas with non-destructive state drafts. The legacy SVG viewer is retained.
type Mode = 'province'|'state'|'region'|'owner'|'terrain'|'continent'|'coastal'|'impassable'|'metric'|'elevation';
type Province = {id:number;rgb:string;kind:'land'|'sea'|'lake';coastal:string;terrain:string;continent:string;state:number|null;region:number;area:number;path:string};
type Field = {key:string;value:string};
type Entity = {id:number;name:string|null;members:number[];base_owner:string|null;manpower:string|null;category:string|null;impassable:string|null;local_supplies:string|null;fields:Field[];history:Field[];source:string;raw:string;lossy_utf8:boolean;nameOverrides?:NameOverrides;vpNameOverrides?:Record<string,NameOverrides>};
type Boundary = {a:number;b:number;path:string};
type Bundle = {schema:string;width:number;height:number;provinces:Province[];states:Record<string,Entity>;regions:Record<string,Entity>;country_colors:Record<string,string>;boundaries:Boundary[];political_status:string;blocked_pairs?:number[][]|null};
const NS='http://www.w3.org/2000/svg';
const validColor=(s:unknown):s is string=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s);
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
function validate(raw:unknown):Bundle {
 if(!raw||typeof raw!=='object')throw Error('Invalid bundle');
 const b=raw as Bundle;
 if(b.schema!=='hoi4-vanilla-map/1'||!positive(b.width)||!positive(b.height)||b.width>100000||b.height>100000||!Array.isArray(b.provinces)||!Array.isArray(b.boundaries)||!b.states||!b.regions||!b.country_colors)throw Error('Unsupported map bundle');
 const ids=new Set<number>();
 for(const p of b.provinces){
  if(!positive(p.id)||ids.has(p.id)||!validColor(p.rgb)||!['land','sea','lake'].includes(p.kind)||typeof p.terrain!=='string'||typeof p.coastal!=='string'||typeof p.continent!=='string'||!positive(p.area)||typeof p.path!=='string'||!/^M[0-9 LMZ]+Z$/.test(p.path)||!positive(p.region)||!Object.prototype.hasOwnProperty.call(b.regions,String(p.region))||(p.state!==null&&(!positive(p.state)||!Object.prototype.hasOwnProperty.call(b.states,String(p.state))))||(p.kind==='land'&&p.state===null))throw Error('Invalid province record');
  ids.add(p.id);
 }
 if(!ids.size)throw Error('Empty map');
 const byId=new Map(b.provinces.map(p=>[p.id,p]));
 for(const [kind,entities] of [['state',b.states],['region',b.regions]] as const){
  const assigned=new Set<number>();
  for(const [key,e] of Object.entries(entities)){
   if(!positive(e.id)||String(e.id)!==key||!Array.isArray(e.members)||(kind==='state'&&!e.members.length)||typeof e.raw!=='string'||typeof e.source!=='string'||!Array.isArray(e.fields)||!Array.isArray(e.history))throw Error('Invalid '+kind+' metadata');
   for(const id of e.members){const p=byId.get(id);if(!p||assigned.has(id)||p[kind]!==e.id)throw Error('Invalid '+kind+' membership');assigned.add(id);}
  }
  for(const p of b.provinces)if(p[kind]!==null&&!assigned.has(p.id))throw Error('Missing '+kind+' membership');
 }
 if(b.blocked_pairs!=null){
  if(!Array.isArray(b.blocked_pairs)||b.blocked_pairs.some(p=>!Array.isArray(p)||p.length!==2||!ids.has(p[0])||!ids.has(p[1])||p[0]>=p[1]))throw Error('Invalid blocked adjacency references');
 }
 const pairs=new Set<string>();
 for(const e of b.boundaries){const key=e.a+':'+e.b;if(!Number.isSafeInteger(e.a)||e.a<0||!positive(e.b)||e.a>=e.b||(e.a!==0&&!ids.has(e.a))||!ids.has(e.b)||pairs.has(key)||typeof e.path!=='string'||!/^M[0-9 LM]+$/.test(e.path))throw Error('Invalid boundary record');pairs.add(key);}
 if(!pairs.size)throw Error('Missing shared boundaries');
 return b;
}
function palette(key:string):string{let h=2166136261;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);return '#'+[h>>>16,h>>>8,h].map(n=>(105+(n&127)).toString(16).padStart(2,'0')).join('');}
const terrainColors:Record<string,string>={plains:'#bdb47e',forest:'#699167',mountain:'#9ba4ab',hills:'#9da16c',desert:'#d6b77e',jungle:'#3e7952',urban:'#85858c',marsh:'#85a99a',ocean:'#42677e',lakes:'#6597ae'};

function mount(b:Bundle,local:boolean){
 let canEdit=local&&isTauri();
 document.body.className='vanilla-app';
 document.body.innerHTML='<header><strong>HOI4 Map Editor</strong><span class="tag">Vanilla atlas · read only</span><select id="v-mode" aria-label="Map mode"><option value="province">Province</option><option value="state">State</option><option value="region">Strategic region</option><option value="owner">Base owner (raw)</option><option value="terrain">Terrain</option><option value="continent">Continent</option><option value="coastal">Coastal (raw)</option><option value="impassable">Impassable states</option><option value="metric">Map attributes (base)</option><option value="elevation" disabled>Elevation (province mean)</option></select><select id="v-metric" aria-label="Map attribute" hidden></select><form id="v-find"><input id="v-query" aria-label="Search" placeholder="Province ID"><button>Find</button></form><details class="v-layer-menu"><summary>Layers</summary><div class="v-layer-panel"><label><input type="checkbox" id="v-province" checked> Province borders</label><label><input type="checkbox" id="v-state" checked> State borders</label><label><input type="checkbox" id="v-country" checked> Base owner borders</label><label><input type="checkbox" id="v-region"> Strategic region borders</label><label><input type="checkbox" id="v-coast" checked> Coast / land edge</label><label><input type="checkbox" id="v-water"> Water borders</label><label class="v-impassable"><input type="checkbox" id="v-impassable" checked> Impassable states</label><label class="v-impassable"><input type="checkbox" id="v-blocked" checked> Blocked province edges</label><label><input type="checkbox" id="v-adaptive"> Simplify overview</label><label><input type="checkbox" id="v-crisp"> Reduce SVG seams</label><label><input type="checkbox" id="v-hover-enabled" checked> Hover highlight</label><hr><label><input type="checkbox" id="v-overlay-rail" disabled> Railways</label><label><input type="checkbox" id="v-overlay-supply" disabled> Supply nodes</label><label><input type="checkbox" id="v-overlay-vp"> Victory points (base)</label><label><input type="checkbox" id="v-overlay-cityNames"> City names (base VP)</label><label><input type="checkbox" id="v-overlay-railLevels" checked> Railway level numbers</label><label><input type="checkbox" id="v-overlay-industry"> Factory counts (C / M / D)</label><label><input type="checkbox" id="v-overlay-capitals" disabled> Base capital states</label><hr><label><input type="checkbox" id="v-overlay-port"> Naval bases (base)</label><label><input type="checkbox" id="v-overlay-airfield"> Air bases (base)</label><label><input type="checkbox" id="v-overlay-fort"> Land forts (base)</label><label><input type="checkbox" id="v-overlay-coastalFort"> Coastal forts (base)</label><label><input type="checkbox" id="v-overlay-seaLinks" disabled> Special sea links</label><hr><button id="v-env-load" type="button">Load environment</button><label><input type="checkbox" id="v-rivers-toggle" disabled> Rivers</label><small id="v-env-status" role="status"></small></div></details><select id="v-renderer" aria-label="Map renderer"><option value="svg">SVG</option><option value="gpu">WebGL 2</option></select><select id="v-language" aria-label="Language"><option value="en">English</option><option value="ko">한국어</option></select><button id="v-sources" type="button">Vanilla sources</button><button id="v-sidebar" type="button" aria-controls="v-inspect" aria-expanded="true">Hide inspector</button><button id="v-undo" type="button" hidden disabled>Undo</button><button id="v-redo" type="button" hidden disabled>Redo</button><button id="v-save-project" type="button" hidden>Save checkpoint</button><button id="v-open-project" type="button" hidden>Saved checkpoints</button><button id="v-export" type="button" hidden disabled>Export (0)</button><button id="v-export-packages" type="button" hidden>Exported mods</button><button id="v-assets" type="button" hidden>Image assets</button><button id="v-back">Legacy viewer</button></header><div class="vanilla-layout"><main><svg id="v-map" xmlns="http://www.w3.org/2000/svg" aria-label="Unified vanilla map"></svg><canvas id="v-gpu" hidden aria-label="GPU vector map"></canvas><svg id="v-rivers" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg><svg id="v-transport" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg><div id="v-transport-legend" hidden></div><div id="v-hover-label" hidden></div><div id="v-metric-legend" hidden></div><nav><button id="v-in">+</button><button id="v-out">−</button><button id="v-fit">Fit</button></nav></main><aside id="v-inspect" aria-label="Region inspector"></aside></div><dialog id="v-source-dialog"><h2>Vanilla source inventory</h2><p id="v-source-status" role="status"></p><div class="v-source-controls"><select id="v-source-category" aria-label="Source category"></select><input id="v-source-filter" aria-label="Search source paths" placeholder="Find file…"><button id="v-source-close" type="button">Close</button></div><p id="v-source-count"></p><div class="v-source-grid"><div id="v-source-list"></div><pre id="v-source-preview">Select a source.</pre></div></dialog><dialog id="v-export-dialog"><h2>Export mod package</h2><dl id="v-export-summary" class="export-counts"></dl><details id="v-export-details"><summary>Technical details</summary><pre id="v-export-preview"></pre></details><p id="v-export-status" role="status" class="checkpoint-status"></p><button id="v-export-result" type="button" hidden>View exported mod</button><div class="v-export-actions"><button id="v-export-close" type="button">Close</button><button id="v-export-confirm" type="button">Create mod package</button></div></dialog><dialog id="v-state-dialog" aria-labelledby="v-state-dialog-title"><form id="v-state-form"><div class="v-state-dialog-head"><div><h2 id="v-state-dialog-title">State editor</h2><p id="v-state-dialog-entity"></p></div><button id="v-state-x" type="button" aria-label="Close">×</button></div><div class="v-state-dialog-body"><p id="v-state-dialog-source"></p><div class="v-editor-tabs" role="group" aria-label="State editor sections"><button type="button" id="v-state-tab-base" aria-pressed="true">Basic properties</button><button type="button" id="v-state-tab-resources" aria-pressed="false">Resources</button><button type="button" id="v-state-tab-buildings" aria-pressed="false">State buildings</button><button type="button" id="v-state-tab-province" aria-pressed="false">Province facilities</button><button type="button" id="v-state-tab-names" aria-pressed="false">Localised names</button><button type="button" id="v-state-tab-politics" aria-pressed="false">Politics</button><button type="button" id="v-state-tab-vp" aria-pressed="false">Victory points</button><button type="button" id="v-state-tab-history" aria-pressed="false">History</button></div><fieldset id="v-state-page-base"><legend>Basic properties</legend><div id="v-state-fields"></div><p class="v-state-note">Declared category slots and cap factor are not effective construction limits. Existing buildings and terrain are unchanged.</p></fieldset><fieldset id="v-state-page-resources" hidden><legend>Resources · base quantities</legend><p id="v-resource-status" class="v-state-note"></p><div id="v-resource-fields"></div></fieldset><fieldset id="v-state-page-buildings" hidden><legend>State buildings</legend><p id="v-building-status" class="v-state-note"></p><div id="v-building-fields"></div></fieldset><fieldset id="v-state-page-province" hidden><legend>Province facilities</legend><p id="v-province-target"></p><p id="v-province-building-status" class="v-state-note"></p><div id="v-province-building-fields"></div></fieldset><fieldset id="v-state-page-names" hidden><legend>Localised names</legend><p id="v-state-name-status" class="v-state-note"></p><div id="v-state-name-fields"></div></fieldset><fieldset id="v-state-page-politics" hidden><legend>Base political history</legend><p id="v-politics-status" class="v-state-note"></p><div id="v-politics-fields"></div></fieldset><fieldset id="v-state-page-vp" hidden><legend>Victory points</legend><p id="v-vp-target"></p><p id="v-vp-status" class="v-state-note"></p><div id="v-vp-fields"></div><h3>Localised names</h3><div id="v-vp-names"></div></fieldset><fieldset id="v-state-page-history" hidden><legend>Dated state history</legend><p id="v-history-status" class="v-state-note"></p><div id="v-history-fields"></div></fieldset><p class="v-state-note">Only the supported fields are editable. Other source data is preserved. Apply saves to this session draft; Export creates native mod files.</p></div><div class="v-state-dialog-foot"><p id="v-state-error" role="alert"></p><div class="v-state-dialog-actions"><button id="v-state-cancel" type="button">Cancel</button><button id="v-state-apply" type="submit" class="v-primary">Apply changes</button></div></div></form></dialog><footer><span id="v-count"></span><span id="v-status" role="status"></span><span id="v-performance"></span><span id="v-zoom"></span></footer>';
 let language:Language='en';try{language=localStorage.getItem('hoi4-atlas-language')==='ko'?'ko':'en';}catch{/* storage unavailable */}
 const layerSearchLabels=new Map(Array.from(document.querySelectorAll<HTMLElement>('.v-layer-panel [id]'),node=>[node.id,(node.closest('label')??node).textContent??''] as const));
 let domainLabelsEnglish=true;const t=(key:string)=>tr(language,key),domainLabel=(key:string)=>domainLabelsEnglish?key:t(key),translateStatic=staticTranslator(document.body);translateStatic(language);document.documentElement.lang=language;
 const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
 const languageEl=el<HTMLSelectElement>('v-language');languageEl.value=language;
 const atlasTag=document.querySelector<HTMLElement>('header .tag')!;
 const refreshAtlasTag=()=>{atlasTag.textContent=t(canEdit?'Vanilla atlas · base state editing (experimental)':'Vanilla atlas · read only');};refreshAtlasTag();
 const modeEl=el<HTMLSelectElement>('v-mode'), query=el<HTMLInputElement>('v-query'), inspector=el('v-inspect'), status=el('v-status');
 const mapInspector=new MapInspector(inspector,t);let inspectTarget=mapInspector.target('overview');
 const crisp=el<HTMLInputElement>('v-crisp');
 const svg=document.querySelector<SVGSVGElement>('#v-map')!;
 const fills=document.createElementNS(NS,'g'), lines=document.createElementNS(NS,'g'), hi=document.createElementNS(NS,'path');
 const viewport=svg.parentElement!;
 const envButton=el<HTMLButtonElement>('v-env-load'),envStatus=el('v-env-status'),riverToggle=el<HTMLInputElement>('v-rivers-toggle'),riverSvg=document.querySelector<SVGSVGElement>('#v-rivers')!;
 const heightOption=modeEl.querySelector<HTMLOptionElement>('option[value="elevation"]')!;
 const environmentBases=new Map<EnvironmentLayer,EnvironmentBase>();
 const environmentDrafts=new Map<EnvironmentLayer,EnvironmentDraft>(ENV_LAYERS.map(layer=>[layer,new Map<number,number>()]));
 let riverReady=false,elevationReady=false,envBusy=false,riverView='',riverBox='';
 let heightByProvince=new Map<number,Elevation>();let riverAudit:RiverAudit|null=null,verifiedPixels=0;
 const riverGroups:{node:SVGGElement;box:Box}[]=[];
 const envErrors:string[]=[];
 if(!local||!isTauri())envButton.disabled=true;
 function envMessage(){envStatus.textContent=(envBusy?t('Loading environment…'):riverReady&&elevationReady?t('Environment loaded'):t('Environment not fully loaded'))+(envErrors.length?' · '+envErrors.join(' · '):'');}
 async function environmentBytes(layer:string){const raw=await invoke<ArrayBuffer|number[]>('read_environment_layer',{layer});return raw instanceof ArrayBuffer?new Uint8Array(raw):Uint8Array.from(raw);}
 async function getEnvironmentBase(layer:EnvironmentLayer){
  let base=environmentBases.get(layer);if(!base){base=decodeEnvironment(await environmentBytes(layer),layer,b.width,b.height);environmentBases.set(layer,base);}return base;
 }
 async function environmentMap(layer:EnvironmentLayer){return effectiveEnvironment(await getEnvironmentBase(layer),layer,environmentDrafts.get(layer)!);}
 function environmentEditCount(){return ENV_LAYERS.filter(layer=>environmentDrafts.get(layer)!.size>0).length;}
 function environmentEdits(){return ENV_LAYERS.flatMap(layer=>{const draft=environmentDrafts.get(layer)!,base=environmentBases.get(layer);return draft.size&&base?[environmentChanges(layer,base,draft)]:[];});}
 async function loadEnvironment(){
  if(envBusy||rasterBusy||!local||!isTauri())return;envBusy=true;envButton.disabled=true;envErrors.length=0;envMessage();
  try{
   if(!riverReady)try{if(!rasterGrid)rasterGrid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);const grid=effectiveGrid(rasterGrid,rasterDraft);verifiedPixels=grid.ids.length;const raster=await environmentMap('rivers'),tiles=riverTiles(raster);const audit=auditRivers(grid,raster);const groups=new Map<string,SVGGElement>();const fragment=document.createDocumentFragment();const next:{node:SVGGElement;box:Box}[]=[];
    for(const tile of tiles){const key=tile.x+':'+tile.y;let group=groups.get(key);if(!group){group=document.createElementNS(NS,'g');groups.set(key,group);fragment.append(group);next.push({node:group,box:[tile.x,tile.y,tile.x+256,tile.y+256]});}const path=document.createElementNS(NS,'path');path.setAttribute('d',tile.path);path.setAttribute('fill',raster.palette[tile.index]);group.append(path);}
    riverSvg.replaceChildren(fragment);riverGroups.push(...next);riverAudit=audit;riverReady=true;riverToggle.disabled=false;riverToggle.checked=true;riverBox='';
   }catch(err){envErrors.push('rivers.bmp: '+String(err));}
   if(!elevationReady)try{if(!verifiedPixels)throw Error('Exact province source verification required');const raster=await environmentMap('heightmap');if(raster.palette.some((c,i)=>c!=='#'+i.toString(16).padStart(2,'0').repeat(3)))throw Error('Expected identity grayscale palette');const values=new Map<number,Elevation>();for(const p of b.provinces)values.set(p.id,elevationStats(raster,p));heightByProvince=values;elevationReady=true;heightOption.disabled=false;
   }catch(err){envErrors.push('heightmap.bmp: '+String(err));}
  }finally{envBusy=false;envButton.disabled=riverReady&&elevationReady;envMessage();sourceSummary();select(selected);schedule();}
 }
 envButton.addEventListener('click',()=>void loadEnvironment());riverToggle.addEventListener('change',()=>schedule());
 function renderRivers(){
  if(!riverReady||!riverToggle.checked){riverSvg.style.display='none';return;}
  riverSvg.style.display='block';const key=view.join(' ');if(key!==riverView){riverSvg.setAttribute('viewBox',key);riverView=key;}
  const box=paddedTiles(visibleBox(view,rect.width,rect.height)),keyBox=box.join(':');if(keyBox!==riverBox){riverBox=keyBox;for(const item of riverGroups)item.node.style.display=intersects(item.box,box)?'':'none';}
 }
 envMessage();
 const sidebar=el<HTMLButtonElement>('v-sidebar'),layout=viewport.parentElement!;
 sidebar.addEventListener('click',()=>{const hide=!inspector.hidden;inspector.hidden=hide;layout.classList.toggle('inspector-hidden',hide);sidebar.setAttribute('aria-expanded',String(!hide));sidebar.textContent=t(hide?'Show inspector':'Hide inspector');});
 const canvas=el<HTMLCanvasElement>('v-gpu'),renderer=el<HTMLSelectElement>('v-renderer'),perf=el('v-performance');
 let gpu:GpuMap|null=null,useGpu=false,lastGpuFrame=0;

 const strokeWidths:Record<Layer,number>={province:.6,water:.6,coast:.6,state:1,country:1.2,region:1.4,impassable:1,blocked:1};
 const layerStyles:Record<Layer,string>={province:'#747c80',state:'#30383f',country:'#20262b',region:'#8d6abe',coast:'#687980',water:'#829faa',impassable:'#d74a4a',blocked:'#d74a4a'};
 const adaptive=el<HTMLInputElement>('v-adaptive');
 function line(color:string,width=1){
  const p=document.createElementNS(NS,'path');p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',String(width));p.setAttribute('vector-effect','non-scaling-stroke');p.setAttribute('pointer-events','none');p.setAttribute('stroke-linecap','butt');return p;
 }
 const selectedLine=line('#ffda79');
 const hoverPath=document.createElementNS(NS,'path');hoverPath.setAttribute('fill','#5ca6f0');hoverPath.setAttribute('fill-opacity','.25');hoverPath.setAttribute('fill-rule','evenodd');hoverPath.setAttribute('pointer-events','none');
 const blockedLine=line(layerStyles.blocked,strokeWidths.blocked);blockedLine.dataset.layer='blocked';blockedLine.setAttribute('stroke-dasharray','4 3');
 const defs=document.createElementNS(NS,'defs'),pattern=document.createElementNS(NS,'pattern'),stripe=document.createElementNS(NS,'rect'),hatch=document.createElementNS(NS,'path');
 pattern.id='v-impassable-hatch';pattern.setAttribute('patternUnits','userSpaceOnUse');pattern.setAttribute('patternTransform','rotate(45)');stripe.setAttribute('fill','#e34b4b');stripe.setAttribute('fill-opacity','.48');pattern.append(stripe);defs.append(pattern);
 hatch.setAttribute('fill','url(#v-impassable-hatch)');hatch.setAttribute('fill-rule','evenodd');hatch.setAttribute('pointer-events','none');
 hatch.setAttribute('d',b.provinces.filter(p=>p.state!==null&&b.states[String(p.state)]?.impassable==='yes').map(p=>p.path).join(''));
 hi.setAttribute('fill','#ffd166');hi.setAttribute('fill-opacity','.27');hi.setAttribute('fill-rule','evenodd');hi.setAttribute('pointer-events','none');
 fills.setAttribute('shape-rendering','auto');
 svg.append(defs,fills,hatch,hoverPath,hi,lines,selectedLine);
 const byId=new Map(b.provinces.map(p=>[p.id,p]));const provinceBounds=new Map<number,Box>();
 for(const p of b.provinces)provinceBounds.set(p.id,bounds(p.path));
 let fillBatches:{node:SVGPathElement;box:Box}[]=[],fillMode:Mode|null=null;
 let mode:Mode='province',selected:number|null=null,view=[0,0,b.width,b.height];
 let groups=new Map<string,Province[]>();
 const statePairs:[number,number][]=[],regionPairs:[number,number][]=[];
 for(const e of b.boundaries){const a=byId.get(e.a),c=byId.get(e.b);if(!a||!c)continue;if(a.state!==null&&c.state!==null&&a.state!==c.state)statePairs.push([a.state,c.state]);if(a.region!==c.region)regionPairs.push([a.region,c.region]);}
 const stateColors=adjacentPalette(Object.values(b.states).map(s=>s.id),statePairs),regionColors=adjacentPalette(Object.values(b.regions).map(r=>r.id),regionPairs);
 const state=(p:Province)=>p.state===null?undefined:b.states[String(p.state)];
 const owner=(p:Province)=>state(p)?.base_owner||null;
 const data=new Map(Object.values(b.states).map(e=>[e.id,stateData(e)]));
 const weatherCache=new Map<number,Weather>();
 function regionWeather(e:Entity){let result=weatherCache.get(e.id);if(!result){result=weather(e.raw);weatherCache.set(e.id,result);}return result;}
 const originalStates=new Map(Object.values(b.states).map(e=>[e.id,e]));
 const originalRegions=new Map(Object.values(b.regions).map(e=>[e.id,e]));
 const navalCatalog=[...new Set([...originalRegions.values()].flatMap(e=>{const s=regionNavalTerrain(e.raw);return s.value&&!s.issue?[s.value]:[];}))].sort();
 const originalDefinitions=new Map(b.provinces.map(p=>[p.id,{terrain:p.terrain,continent:p.continent}]));
 const currentDefinitions=new Map(originalDefinitions),definitionCatalog=provincePropertyCatalog(b.provinces);
 let continentLabels=new Map<string,string>();
 const countryDrafts=new Map<string,CountryCapitalChange>();
 let countryPoliticsDrafts:PoliticsDraft[]=[];
 let countryReferenceDrafts:RefDraft[]=[];
 type CreatedCountry={plan:CountryCreatePlan;states:{before:Entity;after:Entity}[];capital:Capital};
 const createdCountries=new Map<number,CreatedCountry>();let nextCountryDraftId=1;
 let countryStateProjection=new Map<number,Entity>();
 const countryDraftsList=()=>[...createdCountries.values()];
 const countryDraftSlot=(tag:string|undefined)=>tag===undefined?undefined:[...createdCountries].find(([,d])=>d.plan.request.tag===tag);
 const reservedCountryState=(id:number)=>countryDraftsList().some(d=>d.states.some(s=>s.before.id===id));
 let countryColorDraft:ColorDraft|undefined;
 let countryNameEdits:CountryNameEdit[]=[];
 let countryCultureDrafts:CultureDraft[]=[];
 let countryFlagDrafts:FlagSet[]=[];
 const territorySelection=new Set<number>();
 const originalCountryColors={...b.country_colors};
 const originalPlacement=new Map<PlacementPath,string>(),currentPlacement=new Map<PlacementPath,string>();
 const originalTransport=new Map<TransportPath,string>(),currentTransport=new Map<TransportPath,string>();let railSelection:number[]=[];let transportParseIssues=false;
 let inventory:Inventory|null=null,rails:Rail[]|null=null,supply:Supply[]|null=null,railByProvince=new Map<number,Rail[]>(),supplyByProvince=new Map<number,Supply[]>();
 let special:Adjacency[]|null=null;const specialByProvince=new Map<number,Adjacency[]>();
 const capitals:Capital[]=[],countryLabels=new Map<string,string>(),placementsByState=new Map<number,Placement[]>();let capitalLoaded=false,placementLoaded=false;
 const english=new Map<string,string>(),korean=new Map<string,string>();let englishCountries=new Map<string,string>(),koreanCountries=new Map<string,string>();const countryNameSources:Record<DisplayLanguage,string[]>={english:[],korean:[]};
 const localized=new Map<string,string>(),catalog=new Map<string,Definition[]>(),sourceIssues:string[]=[];
 const stateNameCatalogs=new Map<GameLanguage,NameCatalog>(),vpNameCatalogs=new Map<GameLanguage,NameCatalog>(),regionNameCatalogs=new Map<GameLanguage,NameCatalog>();
 let politicalTags:string[]=[];
 let ideologyLocEdits:IdeologyLocEdit[]=[];
 function applyIdeologyLoc(entries:readonly EditReplacement<IdeologyLocEdit[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyLocEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid ideology localisation transaction');ideologyLocEdits=ready[0];}
 function editIdeologyLoc(edit:IdeologyLocEdit){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');const after=stageIdeologyLoc(ideologyLocEdits,edit);if(JSON.stringify(after)===JSON.stringify(ideologyLocEdits))return;if(edits.commit([{id:1,before:ideologyLocEdits,after}],applyIdeologyLoc))refreshAfterTransaction();}
 let ideologyColorEdits:IdeologyColorEdit[]=[];
 function applyIdeologyColors(entries:readonly EditReplacement<IdeologyColorEdit[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyColorEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid ideology color transaction');ideologyColorEdits=ready[0];}
 function editIdeologyColor(edit:IdeologyColorEdit){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');const after=stageIdeologyColor(ideologyColorEdits,edit);if(JSON.stringify(after)===JSON.stringify(ideologyColorEdits))return;if(edits.commit([{id:1,before:ideologyColorEdits,after}],applyIdeologyColors))refreshAfterTransaction();}
 let ideologyFactionNames:FactionNameDraft[]=[];
 function applyFactionNames(entries:readonly EditReplacement<FactionNameDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyFactionNames:undefined,e=>e.after);if(ready.length!==1||!ideologySource)throw Error('Invalid faction name transaction');validateFactionNames(validateIdeologyDrafts(ideologySource,ideologyDrafts,ideologyTypeExtensions),ready[0]);ideologyFactionNames=ready[0];}
 function editFactionNames(source:ReturnType<typeof sourceIdeologyIds>,draft:FactionNameDraft){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');ideologySource=source;const after=stageFactionNames(validateIdeologyDrafts(source,ideologyDrafts,ideologyTypeExtensions),ideologyFactionNames,draft);if(JSON.stringify(after)===JSON.stringify(ideologyFactionNames))return;if(edits.commit([{id:1,before:ideologyFactionNames,after}],applyFactionNames))refreshAfterTransaction();}
 let ideologyAttributeEdits:IdeologyAttributeEdit[]=[];
 function applyIdeologyAttributes(entries:readonly EditReplacement<IdeologyAttributeEdit[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyAttributeEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid ideology attribute transaction');ideologyAttributeEdits=ready[0];}
 function editIdeologyAttribute(edit:IdeologyAttributeEdit){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');const after=stageIdeologyAttribute(ideologyAttributeEdits,edit);if(JSON.stringify(after)===JSON.stringify(ideologyAttributeEdits))return;if(edits.commit([{id:1,before:ideologyAttributeEdits,after}],applyIdeologyAttributes))refreshAfterTransaction();}
 let ideologyModifierEdits:IdeologyModifierEdit[]=[];
 function applyIdeologyModifiers(entries:readonly EditReplacement<IdeologyModifierEdit[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyModifierEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid ideology modifier transaction');ideologyModifierEdits=ready[0];}
 function editIdeologyModifier(edit:IdeologyModifierEdit){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');const after=stageIdeologyModifier(ideologyModifierEdits,edit);if(JSON.stringify(after)===JSON.stringify(ideologyModifierEdits))return;if(edits.commit([{id:1,before:ideologyModifierEdits,after}],applyIdeologyModifiers))refreshAfterTransaction();}
 let ideologyRuleEdits:IdeologyRuleEdit[]=[];
 function applyIdeologyRules(entries:readonly EditReplacement<IdeologyRuleEdit[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyRuleEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid ideology rule transaction');ideologyRuleEdits=ready[0];}
 function editIdeologyRule(edit:IdeologyRuleEdit){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');const after=stageIdeologyRule(ideologyRuleEdits,edit);if(JSON.stringify(after)===JSON.stringify(ideologyRuleEdits))return;if(edits.commit([{id:1,before:ideologyRuleEdits,after}],applyIdeologyRules))refreshAfterTransaction();}
 let originalCharacterDrafts:OriginalCharacterDraft[]=[];
 function applyOriginalCharacterDrafts(entries:readonly EditReplacement<OriginalCharacterDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?originalCharacterDrafts:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid original character transaction');validateOriginalCharacterDrafts(ready[0]);for(const d of ready[0])for(const c of d.changes){const political=originalPoliticalRole(c.field);if(political&&c.value!=='remove'){const add=originalPoliticalAdd(c.id,political,c.value);if(political==='country_leader'){if(!leaderIdeologyTypes(leaderIdeologyRaws,[],[]).some(t=>t.id===add.identity))throw Error('Unknown original ideology subtype');}else{const slot=advisorSlotCatalog(advisorTagSources.map(s=>s.raw)).find(s=>s.id===add.identity);if(!slot||slot.requiresLedger!==!!add.ledger)throw Error('Unknown original advisor slot or invalid ledger');}}const role=originalTraitRole(c.field);if(!role)continue;const ids=originalTraitIds(c.value);if(role==='country_leader'||role==='advisor'){if(ids.some(id=>originalCountryTraitIds.filter(x=>x.toLowerCase()===id.toLowerCase()).length!==1||!originalCountryTraitIds.includes(id)))throw Error('Unknown or ambiguous original country trait');}else if(role==='scientist'){if(ids.some(id=>!loadedScientists?.traits.includes(id)))throw Error('Unknown original scientist trait');}else{for(const id of ids){const rows=originalUnitTraits.filter(x=>x.id.toLowerCase()===id.toLowerCase());if(rows.length!==1||rows[0].id!==id||!unitTraitFits(rows[0].types,role))throw Error('Unknown or incompatible original military trait');}}}originalCharacterDrafts=ready[0];}
 function editOriginalPortraitBatch(path:string,original:string,id:string,changes:readonly OriginalCharacterChange[]){
  if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Character editing unavailable');
  const before=originalCharacterDrafts,after=stageOriginalPortraitBatch(before,path,original,id,changes);
  if(JSON.stringify(before)!==JSON.stringify(after)&&edits.commit([{id:1,before,after}],applyOriginalCharacterDrafts))refreshAfterTransaction();
 }
 function editOriginalCharacter(path:string,original:string,change:OriginalCharacterChange|null,id:string,field:string){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Character editing unavailable');const before=originalCharacterDrafts,after=stageOriginalCharacter(before,path,original,change,id,field);if(JSON.stringify(before)!==JSON.stringify(after)&&edits.commit([{id:1,before,after}],applyOriginalCharacterDrafts))refreshAfterTransaction();}
 let loadedAdvisorSlots:AdvisorSlotRecord[]=[];
 let advisorCategoryDraft:AdvisorCategoryDraft|null=null;let advisorTagSources:IdeaTagSource[]=[];
 async function loadAdvisorTagSources():Promise<IdeaTagSource[]>{const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/idea_tags\/.+\.txt$/i.test(p))??[];if(!paths.length||paths.length>500||paths.some(p=>!/^common\/idea_tags\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat idea tag catalog required');const rows:IdeaTagSource[]=[];let bytes=0;for(const path of paths){const raw=await invoke<string>('read_vanilla_source',{path});bytes+=raw.length*2;if(bytes>40*1024*1024)throw Error('Idea tag catalog too large');rows.push({path,raw});}if(advisorCategoryDraft){const previous=advisorTagSources.find(s=>s.path===advisorCategoryDraft!.path);if(!previous||rows.find(s=>s.path===previous.path)?.raw!==previous.raw)throw Error('Advisor source changed; restart the session');}advisorTagSources=rows;return rows;}
 function effectiveAdvisorSlots(d=advisorCategoryDraft):AdvisorSlotRecord[]{return d?planAdvisorCategory(advisorTagSources,d).catalog:advisorSlotCatalog(advisorTagSources.map(s=>s.raw));}
 async function loadAdvisorSlots():Promise<AdvisorSlotRecord[]>{loadedAdvisorSlots=[];await loadAdvisorTagSources();loadedAdvisorSlots=effectiveAdvisorSlots();return loadedAdvisorSlots;}
 function applyAdvisorCategory(entries:readonly EditReplacement<AdvisorCategoryDraft|null>[]){const ready=prepareReplacements(entries,id=>id===1?advisorCategoryDraft:undefined,e=>e.after);if(ready.length!==1||!advisorTagSources.length)throw Error('Invalid advisor category transaction');const next=effectiveAdvisorSlots(ready[0]);for(const d of characterDrafts)for(const a of d.advisors??[])if(!next.some(s=>s.id===a.slot))throw Error('Advisor slot is referenced by '+d.id);validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,effectiveLeaderTypes(),effectiveAdvisorTraits(),effectiveUnitCatalog(),next);advisorCategoryDraft=ready[0];loadedAdvisorSlots=next;}
 function editAdvisorCategory(d:AdvisorCategoryDraft|null){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Advisor category editing unavailable');const after=d?{...d,slots:d.slots.map(s=>({...s}))}:null;if(JSON.stringify(after)!==JSON.stringify(advisorCategoryDraft)&&edits.commit([{id:1,before:advisorCategoryDraft,after}],applyAdvisorCategory))refreshAfterTransaction();}

 let loadedFocusIds:string[]=[];
 async function loadFocusIds(){loadedFocusIds=[];const root='common/national_focus/';const paths=inventory?.files.map(f=>f.path).filter(p=>p.startsWith(root)&&/\.txt$/i.test(p))??[];if(!paths.length||paths.length>2000||paths.some(p=>p.slice(root.length).includes('/')))throw Error('Complete flat national focus catalog required');const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),160*1024*1024);const scan=combineCatalogScan(read,scanFocusCatalog(read.value));loadedFocusIds=scan.complete?scan.value:[];return scan;}
 let loadedScientists:ScientistCatalog|undefined;
 async function loadScientists():Promise<ScientistCatalog>{loadedScientists={specializations:[],traits:[]};async function catalog(root:string){const paths=inventory?.files.map(f=>f.path).filter(p=>p.startsWith(root+'/')&&/\.txt$/i.test(p))??[];if(!paths.length||paths.length>500||paths.some(p=>p.slice(root.length+1).includes('/')))throw Error('Complete flat scientist catalog required: '+root);const raws:string[]=[];let bytes=0;for(const path of paths){const raw=await invoke<string>('read_vanilla_source',{path});bytes+=raw.length*2;if(bytes>40*1024*1024)throw Error('Scientist catalog too large');raws.push(raw);}return scientistDefinitionIds(raws);}const specializations=await catalog('common/special_projects/specialization'),traits=await catalog('common/scientist_traits');loadedScientists={specializations,traits};return loadedScientists;}
 let characterDrafts:CharacterDraft[]=[];let characterSourceIds:string[]=[];
 function effectiveCharacterSourceIds(countries=countryDraftsList()):string[]{return [...characterSourceIds,...countries.flatMap(d=>Object.entries(d.plan.texts).filter(([p])=>p.startsWith('common/characters/')).flatMap(([path,raw])=>parseCharacterSource({path,raw,origin:'draft'}).map(r=>r.id)))];}let leaderIdeologyRaws:string[]=[];let originalCountryTraitIds:string[]=[];let countryTraitDrafts:CountryTraitDraft[]=[];
 let originalUnitTraits:UnitTraitRecord[]=[];let countryTraitsComplete=false,unitTraitsComplete=false;let unitTraitDrafts:UnitTraitDraft[]=[];
 function unitReserved(drafts=countryTraitDrafts){return [...originalCountryTraitIds,...drafts.map(d=>d.id)].flatMap(id=>[id,id+'_desc']);}
 function effectiveUnitCatalog(drafts=unitTraitDrafts,country=countryTraitDrafts){return effectiveUnitTraits(originalUnitTraits,drafts,unitReserved(country));}
 function applyUnitTraits(entries:readonly EditReplacement<UnitTraitDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?unitTraitDrafts:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid unit trait transaction');validateUnitTraits(originalUnitTraits,ready[0],unitReserved());validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,effectiveLeaderTypes(),effectiveAdvisorTraits(),effectiveUnitCatalog(ready[0]));unitTraitDrafts=ready[0];}
 function editUnitTraits(drafts:UnitTraitDraft[]){if(!unitTraitsComplete||!countryTraitsComplete||!canEdit||exporting||envBusy||rasterBusy)throw Error('Trait editing unavailable');if(edits.commit([{id:1,before:unitTraitDrafts,after:drafts.map(d=>({...d,types:[...d.types],skills:d.skills.map(s=>({...s})),factors:d.factors.map(s=>({...s})),modifiers:d.modifiers?.map(s=>({...s})),unlock:cloneUnitUnlock(d.unlock),growth:cloneUnitGrowth(d.growth),icon:d.icon?.slice()}))}],applyUnitTraits))refreshAfterTransaction();}
 async function loadOriginalUnitTraits(){originalUnitTraits=[];unitTraitsComplete=false;const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/unit_leader\/.+\.txt$/i.test(p))??[];if(!paths.length||paths.length>500||paths.some(p=>!/^common\/unit_leader\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat unit leader trait catalog required');const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),80*1024*1024);const scan=combineCatalogScan(read,scanCatalogRecords(read.value,s=>parseUnitTraitCatalogFile(s.path,s.raw)));unitTraitsComplete=scan.complete;originalUnitTraits=scan.complete?scan.value:[];return scan;}
 async function loadUnitTraits(){const scan=await loadOriginalUnitTraits();if(!scan.complete)throw Error(scan.diagnostics.join('\n')||'Incomplete unit trait catalog');return effectiveUnitCatalog();}
 function effectiveAdvisorTraits(drafts=countryTraitDrafts){return effectiveCountryTraits(originalCountryTraitIds,drafts);}
 function applyCountryTraits(entries:readonly EditReplacement<CountryTraitDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?countryTraitDrafts:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid trait transaction');validateCountryTraits(originalCountryTraitIds,ready[0]);validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,effectiveLeaderTypes(),effectiveAdvisorTraits(ready[0]),effectiveUnitCatalog(unitTraitDrafts,ready[0]));countryTraitDrafts=ready[0];}
 function editCountryTraits(drafts:CountryTraitDraft[]){if(!countryTraitsComplete||!canEdit||exporting||envBusy||rasterBusy)throw Error('Trait editing unavailable');if(edits.commit([{id:1,before:countryTraitDrafts,after:drafts.map(d=>({...d,modifiers:d.modifiers.map(m=>({...m}))}))}],applyCountryTraits))refreshAfterTransaction();}
 let originalCountryTraitFrames=new Map<string,number>();
 async function loadCountryTraitScan(){originalCountryTraitFrames=new Map();originalCountryTraitIds=[];countryTraitsComplete=false;const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/country_leader\/.+\.txt$/i.test(p))??[];if(!paths.length||paths.length>500||paths.some(p=>!/^common\/country_leader\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat country leader trait catalog required');const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),80*1024*1024);const scan=combineCatalogScan(read,scanSourceCatalog(read.value,raws=>countryLeaderTraitIds(raws,true)));countryTraitsComplete=scan.complete;originalCountryTraitIds=scan.complete?scan.value:[];if(scan.complete)originalCountryTraitFrames=countryTraitFrames(read.value.map(s=>s.raw));return scan;}
 async function loadAdvisorTraits():Promise<string[]>{const scan=await loadCountryTraitScan();if(!scan.complete)throw Error(scan.diagnostics.join('\n')||'Incomplete country trait catalog');return effectiveAdvisorTraits();}
 function effectiveLeaderTypes(drafts=ideologyDrafts,extensions=ideologyTypeExtensions):LeaderIdeologyType[]{return leaderIdeologyRaws.length?leaderIdeologyTypes(leaderIdeologyRaws,drafts,extensions):[];}
 async function loadLeaderTypes():Promise<LeaderIdeologyType[]>{const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/ideologies\/.+\.txt$/i.test(p))??[];if(!paths.length||paths.length>500||paths.some(p=>!/^common\/ideologies\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat ideology catalog required');const raws:string[]=[];let bytes=0;for(const path of paths){const raw=await invoke<string>('read_vanilla_source',{path});bytes+=raw.length*2;if(bytes>80*1024*1024)throw Error('Ideology catalog too large');raws.push(raw);}const types=leaderIdeologyTypes(raws,ideologyDrafts,ideologyTypeExtensions);leaderIdeologyRaws=raws;return types;}
 function applyCharacterDrafts(entries:readonly EditReplacement<CharacterDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?characterDrafts:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid character transaction');validateCharacterDrafts(effectiveCharacterSourceIds(),ready[0],effectiveLeaderTypes(),effectiveAdvisorTraits(),effectiveUnitCatalog(),loadedAdvisorSlots,loadedScientists,loadedFocusIds);validateIndependentRecruitments(ready[0],countryReferenceDrafts,characterDrafts);for(const d of ready[0])validateCharacterRuntime(d.id,d.runtime,runtimeCountries(),effectiveLeaderTypes().map(t=>t.group));characterDrafts=ready[0];}
 function editCharacters(sourceIds:readonly string[],drafts:CharacterDraft[]){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Character editing unavailable');characterSourceIds=[...sourceIds];validateCharacterDrafts(effectiveCharacterSourceIds(),drafts,effectiveLeaderTypes(),effectiveAdvisorTraits(),effectiveUnitCatalog(),loadedAdvisorSlots,loadedScientists,loadedFocusIds);if(edits.commit([{id:1,before:characterDrafts,after:drafts.map(cloneCharacterDraft)}],applyCharacterDrafts))refreshAfterTransaction();}
 let ideologyDrafts:IdeologyDraft[]=[];let ideologySource:ReturnType<typeof sourceIdeologyIds>|undefined;
 let contentEdits:ContentDraft[]=[];
 function applyContentDrafts(entries:readonly EditReplacement<ContentDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?contentEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid content transaction');validateContentDrafts(ready[0]);contentEdits=ready[0];}
 const contentEditable=()=>canEdit&&!edits.isInvalid&&!exporting&&!envBusy&&!rasterBusy&&!projectSaving;
 async function editContent(path:string,original:string,change:ContentChange,restore=false){if(!contentEditable())throw Error('Content editing unavailable');const before=JSON.stringify(projectPayload()),after=stageContentChange(contentEdits,path,original,change,restore);if(JSON.stringify(contentEdits)===JSON.stringify(after))return;await invoke('preflight_content_edits',{drafts:after,gfxEdits});if(!contentEditable()||before!==JSON.stringify(projectPayload()))throw Error('Session changed during content validation');if(edits.commit([{id:1,before:contentEdits,after}],applyContentDrafts))refreshAfterTransaction();}
 let sharedScriptEdits:SharedScriptDraft[]=[];
 function canStageShared(){return canEdit&&!edits.isInvalid&&!exporting&&!envBusy&&!rasterBusy&&!projectSaving;}
 function applySharedDraft(entries:readonly EditReplacement<SharedScriptDraft[]>[]){sharedScriptEdits=replaySharedDrafts(sharedScriptEdits,entries);}
 async function stageShared(draft:SharedScriptDraft){
  if(!canStageShared())throw Error('Shared script editing unavailable');
  const before=JSON.stringify(projectPayload()),after=upsertSharedDraft(sharedScriptEdits,draft);
  await invoke('preflight_shared_script_batch',{drafts:after});
  if(!canStageShared()||before!==JSON.stringify(projectPayload()))throw Error('Session changed during script validation');
  if(edits.commit([{id:1,before:sharedScriptEdits,after}],applySharedDraft))refreshAfterTransaction();
 }
 function discardShared(path:string){if(!canStageShared())throw Error('Shared script editing unavailable');const after=removeSharedDraft(sharedScriptEdits,path);if(after.length!==sharedScriptEdits.length&&edits.commit([{id:1,before:sharedScriptEdits,after}],applySharedDraft))refreshAfterTransaction();}
 let gfxEdits:GfxDraft[]=[];
 function applyGfxDraft(entries:readonly EditReplacement<GfxDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?gfxEdits:undefined,e=>e.after);if(ready.length!==1)throw Error('Invalid GFX transaction');validateGfxDrafts(ready[0]);gfxEdits=ready[0];}
 async function stageGfx(request:GfxRequest){if(!canEdit||edits.isInvalid||exporting||envBusy||rasterBusy||projectSaving)throw Error('GFX editing unavailable');const before=JSON.stringify(projectPayload());const digest=await invoke<string>('preflight_generic_gfx',{request});if(!canEdit||edits.isInvalid||exporting||envBusy||rasterBusy||projectSaving||before!==JSON.stringify(projectPayload()))throw Error('Session changed during GFX validation');const draft=validateGfxDraft({...request,digest}),after=upsertGfxDraft(gfxEdits,draft);await invoke('preflight_generic_gfx_batch',{drafts:after});await invoke('preflight_content_edits',{drafts:contentEdits,gfxEdits:after});if(!canEdit||edits.isInvalid||exporting||envBusy||rasterBusy||projectSaving||before!==JSON.stringify(projectPayload()))throw Error('Session changed during GFX batch validation');if(edits.commit([{id:1,before:gfxEdits,after}],applyGfxDraft))refreshAfterTransaction();}
 let ideologyIcons:IdeologyIconDraft[]=[];
 function applyIdeologyIcons(entries:readonly EditReplacement<IdeologyIconDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyIcons:undefined,e=>e.after);if(ready.length!==1||!ideologySource)throw Error('Invalid ideology icon transaction');validateIdeologyIcons(validateIdeologyDrafts(ideologySource,ideologyDrafts,ideologyTypeExtensions),ready[0],effectiveCountryTags());ideologyIcons=ready[0];}
 async function editIdeologyIcon(source:ReturnType<typeof sourceIdeologyIds>,changes:readonly IdeologyIconChange[]):Promise<string[]>{
  if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');
  const after=stageIdeologyIconBatch(validateIdeologyDrafts(source,ideologyDrafts,ideologyTypeExtensions),ideologyIcons,changes,effectiveCountryTags());
  if(JSON.stringify(after)===JSON.stringify(ideologyIcons))return [];
  const before=JSON.stringify(projectPayload());
  // Removing a draft must remain possible even if the original source has since changed.
  const paths=changes.every(x=>x.bytes===null)?[]:await invoke<string[]>('preflight_ideology_icons',{icons:after,drafts:ideologyDrafts,extensions:ideologyTypeExtensions,countries:countryDraftsList().map(d=>d.plan)});
  if(!canEdit||exporting||envBusy||rasterBusy||before!==JSON.stringify(projectPayload()))throw Error('Draft changed during image validation');
  ideologySource=source;
  if(edits.commit([{id:1,before:ideologyIcons,after}],applyIdeologyIcons))refreshAfterTransaction();
  return paths;
 }
 let ideologyTypeExtensions:IdeologyTypeExtension[]=[];
 function applyIdeologyExtensions(entries:readonly EditReplacement<IdeologyTypeExtension[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyTypeExtensions:undefined,e=>e.after);if(ready.length!==1||!ideologySource)throw Error('Invalid ideology type transaction');validateIdeologyIcons(validateIdeologyDrafts(ideologySource,ideologyDrafts,ready[0]),ideologyIcons,effectiveCountryTags());validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,effectiveLeaderTypes(ideologyDrafts,ready[0]),effectiveAdvisorTraits(),effectiveUnitCatalog());ideologyTypeExtensions=ready[0];}
 function stageIdeologyExtensions(source:ReturnType<typeof sourceIdeologyIds>,extensions:IdeologyTypeExtension[]){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');ideologySource=source;validateIdeologyDrafts(source,ideologyDrafts,extensions);if(edits.commit([{id:1,before:ideologyTypeExtensions,after:extensions.map(e=>({...e,type:{...e.type}}))}],applyIdeologyExtensions))refreshAfterTransaction();}
 function applyIdeologyDrafts(entries:readonly EditReplacement<IdeologyDraft[]>[]){const ready=prepareReplacements(entries,id=>id===1?ideologyDrafts:undefined,e=>e.after);if(ready.length!==1||!ideologySource)throw Error('Invalid ideology transaction');const registry=validateIdeologyDrafts(ideologySource,ready[0],ideologyTypeExtensions);validateIdeologyIcons(registry,ideologyIcons,effectiveCountryTags());validateFactionNames(registry,ideologyFactionNames);validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,effectiveLeaderTypes(ready[0],ideologyTypeExtensions),effectiveAdvisorTraits(),effectiveUnitCatalog());for(const d of countryDraftsList()){const r=d.plan.request;const keys=[r.ideology,...(r.popularity?popularityEntries(r.popularity).map(e=>e.key):[])];if(keys.some(k=>!registry.resolve('ideology',k)))throw Error('Ideology is referenced by '+r.tag); }for(const d of countryPoliticsDrafts){if(politicsIdeologyReferences(d.changes).some(k=>!registry.resolve('ideology',k)))throw Error('Ideology is referenced by '+d.tag);}for(const d of characterDrafts)if(d.runtime?.kind==='civil_war'&&!registry.resolve('ideology',d.runtime.target))throw Error('Ideology is referenced by character runtime event');ideologyDrafts=ready[0];}
 function stageIdeologies(source:ReturnType<typeof sourceIdeologyIds>,drafts:IdeologyDraft[]){if(!canEdit||exporting||envBusy||rasterBusy)throw Error('Ideology editing unavailable');ideologySource=source;if(edits.commit<IdeologyDraft[]>([{id:1,before:ideologyDrafts,after:drafts.map(d=>({...d,types:d.types.map(ty=>({...ty})),rules:d.rules?.map(r=>({...r})),modifiers:d.modifiers?.map(m=>({...m})),attributes:d.attributes?.map(a=>({...a}))}))}],applyIdeologyDrafts))refreshAfterTransaction();}
 // Rebuild from live draft identities, so undo/redo and rename never leave stale options.
 const effectiveCountryTags=()=>countryRegistry(politicalTags,countryDraftsList().map(d=>d.plan.request)).ids('country');
 const runtimeCountries=()=>effectiveCountryTags().filter(tag=>/^[A-Z][A-Z0-9]{2}$/.test(tag)&&!/^D\d{2}$/.test(tag));
 let resourceCatalogReady=false,buildingCatalogReady=false,categoryCatalogReady=false;
 const categoryDefinitions=()=>categoryCatalogReady?catalog.get('State categories')??[]:[];
 const resourceDefinitions=()=>resourceCatalogReady?catalog.get('Resources')??[]:[];
 const buildingDefinitions=()=>buildingCatalogReady?catalog.get('Buildings')??[]:[];
 const sourceDialog=el<HTMLDialogElement>('v-source-dialog'),sourceStatus=el('v-source-status'),sourceList=el('v-source-list'),sourcePreview=el('v-source-preview'),sourceFilter=el<HTMLInputElement>('v-source-filter'),sourceCategory=el<HTMLSelectElement>('v-source-category');
 const sourceCount=el('v-source-count'),sourceButton=el<HTMLButtonElement>('v-sources');let sourceRequest=0;
 const loadEntityImage=entityAssetLoader({images:()=>invoke('list_image_sources'),sprites:()=>invoke('list_sprite_sources'),readSprite:path=>invoke('read_sprite_source',{path}),readImage:path=>invoke('read_image_source',{path})});
 const loadContentImage=async(reference:string)=>{const staged=gfxEdits.find(d=>d.name===reference);if(staged){const bytes=staged.imported?Uint8Array.from(staged.imported):new Uint8Array(await invoke<ArrayBuffer>('read_image_source',{path:staged.texture}));return {path:staged.texture,bytes,origin:'draft' as const,frames:1};}return loadEntityImage(reference);};
 mountCountryTraitBrowser(sourceButton,{paths:()=>inventory?.files.map(f=>f.path)??[],read:path=>invoke<string>('read_vanilla_source',{path}),contentDrafts:()=>contentEdits,contentEditable,applyContent:editContent,displayLanguage:()=>language==='ko'?'korean':'english',loadNames:()=>loadEntityNames('traits'),loadImage:loadEntityImage,sourceFrame:id=>originalCountryTraitFrames.get(id.toLowerCase()),label:domainLabel,load:loadCountryTraitScan,drafts:()=>countryTraitDrafts,editable:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy,apply:editCountryTraits});
 mountUnitTraitBrowser(sourceButton,{paths:()=>inventory?.files.map(f=>f.path)??[],read:path=>invoke<string>('read_vanilla_source',{path}),contentDrafts:()=>contentEdits,contentEditable,applyContent:editContent,displayLanguage:()=>language==='ko'?'korean':'english',loadNames:()=>loadEntityNames('traits'),loadImage:loadEntityImage,label:domainLabel,load:async()=>{const scan=await loadOriginalUnitTraits();try{const country=await loadCountryTraitScan();return {value:scan.value,complete:scan.complete&&country.complete,diagnostics:[...scan.diagnostics,...country.diagnostics]};}catch(e){return {value:scan.value,complete:false,diagnostics:[...scan.diagnostics,String(e)]};}},drafts:()=>unitTraitDrafts,reserved:unitReserved,editable:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy,apply:editUnitTraits});
 mountAdvisorCategoryEditor(sourceButton,{label:domainLabel,editable:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy,load:loadAdvisorTagSources,draft:()=>advisorCategoryDraft,apply:editAdvisorCategory});
 async function loadEntityNames(domain:EntityDisplayDomain){const paths=inventory?.files.map(f=>f.path).filter(p=>entityDisplayFile(p,domain)!==undefined)??[];if(paths.length>500)throw Error('Display localisation file limit');const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),80*1024*1024);const catalog=emptyEntityDisplayCatalog();const diagnostics=[...read.diagnostics];for(const lang of ['english','korean'] as const){const sources=read.value.filter(s=>entityDisplayFile(s.path,domain)===lang);if(!paths.some(p=>entityDisplayFile(p,domain)===lang))continue;const valid=sources.filter(s=>{const header=s.raw.replace(/^\uFEFF/,'').split(/\r?\n/).find(l=>l.trim()&&!l.trimStart().startsWith('#'))?.trim();if(header==='l_'+lang+':')return true;diagnostics.push(s.path+': Unexpected localisation header');return false;});if(valid.length===paths.filter(p=>entityDisplayFile(p,domain)===lang).length)catalog[lang]=literalDisplayNames(valid.map(s=>s.raw),lang);}return {catalog,diagnostics};}
 const displayLanguage=():DisplayLanguage=>language==='ko'?'korean':'english';
 mountMapSourceBrowser(sourceButton,{previewCompared:async selectionId=>{const data=await invoke<ArrayBuffer|number[]>('preview_compared_map',{selectionId});return JSON.parse(new TextDecoder().decode(data instanceof ArrayBuffer?new Uint8Array(data):Uint8Array.from(data)));},preview:async selectionId=>{const data=await invoke<ArrayBuffer|number[]>('preview_physical_map',{selectionId:selectionId??null});return JSON.parse(new TextDecoder().decode(data instanceof ArrayBuffer?new Uint8Array(data):Uint8Array.from(data)));},label:domainLabel,vanilla:()=>invoke('list_physical_vanilla_root'),selectMod:()=>invoke('select_physical_mod_root'),readVanilla:path=>invoke('read_physical_vanilla_source',{path}),readMod:(selectionId,path)=>invoke('read_physical_mod_source',{selectionId,path})});
 mountSharedScriptBrowser(sourceButton,{label:domainLabel,vanilla:()=>invoke('list_physical_vanilla_root'),selectMod:()=>invoke('select_physical_mod_root'),readVanilla:path=>invoke('read_physical_vanilla_source',{path}),readMod:(selectionId,path)=>invoke('read_physical_mod_source',{selectionId,path}),exportScript:request=>invoke('export_shared_script',{request}),exportNew:request=>invoke('export_new_shared_script',{request}),scanUses:id=>invoke('scan_shared_script_dependencies',{id}),editable:canStageShared,drafts:()=>sharedScriptEdits,applyDraft:stageShared,applyDiscard:discardShared});
 async function loadSharedReferences(){
  if(!local||!isTauri())throw Error('Local vanilla source required');
  const physical=await invoke<{files:{path:string;text:boolean}[];warnings:string[]}>('list_physical_vanilla_root');
  const paths=physical.files.filter(f=>f.text&&sharedScriptDomain(f.path)!==undefined).map(f=>f.path);
  if(paths.length>5000)throw Error('Shared script file limit');
  const read=await readCatalogSources(paths,path=>invoke<string>('read_physical_vanilla_source',{path}),160*1024*1024);
  const scan=scanSharedScripts(read.value.map(s=>({...s,layerId:'vanilla'})));
  return {records:scan.records,diagnostics:[...physical.warnings,...read.diagnostics,...scan.diagnostics],complete:read.complete&&scan.complete&&!physical.warnings.length};
 }
 mountFocusBrowser(sourceButton,{loadSharedReferences,drafts:()=>contentEdits,gfxDrafts:()=>gfxEdits,editable:contentEditable,applyContent:editContent,loadImage:loadContentImage,displayLanguage,loadNames:()=>loadEntityNames('focus'),label:domainLabel,paths:()=>inventory?.files.map(f=>f.path)??[],read:path=>invoke<string>('read_vanilla_source',{path}),countries:runtimeCountries,name:tag=>countryLabels.get(tag)??tag});
 mountIdeaBrowser(sourceButton,{loadSharedReferences,drafts:()=>contentEdits,gfxDrafts:()=>gfxEdits,editable:contentEditable,applyContent:editContent,loadImage:loadContentImage,displayLanguage,loadNames:()=>loadEntityNames('ideas'),label:domainLabel,paths:()=>inventory?.files.map(f=>f.path)??[],read:path=>invoke<string>('read_vanilla_source',{path}),countries:runtimeCountries,name:tag=>countryLabels.get(tag)??tag});
 mountCharacterBrowser(sourceButton,{loadSharedReferences,loadImage:loadEntityImage,label:domainLabel,displayLanguage,loadNames:()=>loadEntityNames('characters'),originalEdits:()=>originalCharacterDrafts,applyOriginal:editOriginalCharacter,applyPortraitBatch:editOriginalPortraitBatch,countries:runtimeCountries,countryName:tag=>countryLabels.get(tag)??tag,loadLeaderTypes,loadAdvisorTraits,loadAdvisorSlots,loadScientists,loadFocusIds,loadUnitTraits,drafts:()=>characterDrafts,editable:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy,apply:editCharacters,paths:()=>inventory?.files.map(f=>f.path)??[],ready:()=>inventory!==null,read:async path=>effectiveCountryHistory(path)??await invoke<string>('read_vanilla_source',{path}),generated:()=>countryDraftsList().flatMap(d=>Object.entries(d.plan.texts).filter(([p])=>/^(common\/characters|history\/countries)\/.+\.txt$/i.test(p)).map(([path,raw])=>({path,raw:effectiveCountryHistory(path)??raw})))});
 mountIdeologyBrowser(sourceButton,{loadSharedReferences,loadImage:loadEntityImage,label:domainLabel,displayLanguage,loadNames:()=>loadEntityNames('ideologies'),paths:()=>inventory?.files.map(f=>f.path)??[],readOriginal:path=>invoke<string>('read_vanilla_source',{path}),drafts:()=>ideologyDrafts,factionNames:()=>ideologyFactionNames,applyFactionNames:editFactionNames,attributeEdits:()=>ideologyAttributeEdits,applyAttribute:editIdeologyAttribute,countries:()=>effectiveCountryTags().filter(tag=>/^[A-Z][A-Z0-9]{2}$/.test(tag)&&!/^D\d{2}$/.test(tag)),originalIcons:()=>invoke<{targets:IdeologyIconTarget[];diagnostics:string[]}>('list_original_ideology_icons'),icons:()=>ideologyIcons,applyIcon:editIdeologyIcon,modifierEdits:()=>ideologyModifierEdits,applyModifier:editIdeologyModifier,ruleEdits:()=>ideologyRuleEdits,applyRule:editIdeologyRule,extensions:()=>ideologyTypeExtensions,applyExtensions:stageIdeologyExtensions,locEdits:()=>ideologyLocEdits,applyLoc:editIdeologyLoc,colorEdits:()=>ideologyColorEdits,applyColor:editIdeologyColor,editable:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy,apply:stageIdeologies});
 mountFlagBrowser(sourceButton,{label:domainLabel,paths:()=>inventory?.files.map(f=>f.path)??[],readOriginal:path=>invoke<string>('read_vanilla_source',{path}),name:tag=>countryLabels.get(tag)??tag,list:tag=>invoke<string[]>('list_country_flags',{tag}),inventory:loadEntityImage.flagVariants,ideologyGroups:async()=>[...new Set((await loadLeaderTypes()).map(t=>t.group))],readImage:async path=>new Uint8Array(await invoke<ArrayBuffer>('read_image_source',{path})),read:(tag,stem)=>invoke<number[][]>('read_country_flags',{tag,stem}),draft:stem=>countryFlagDrafts.find(d=>d.stem===stem),applyFlag:editCountryFlag,restoreFlag:restoreCountryFlag,editable:()=>canEdit&&capitalLoaded&&!exporting&&!stateLifecycleChanged()});
 mountCountryBrowser(sourceButton,{draftCharacterSource:()=>characterDraftSource(characterDrafts).raw,draftIdeologies:()=>ideologyDrafts.map(d=>d.id),paths:()=>inventory?.files.map(f=>f.path)??[],read:async path=>effectiveCountryHistory(path)??([...countryStateProjection.values()].find(s=>s.source===path)?.raw??countryDraftsList().find(d=>Object.prototype.hasOwnProperty.call(d.plan.texts,path))?.plan.texts[path])??(path===COLOR_PATH?countryColorDraft?.modified:(effectiveCountryHistory(path)??countryCultureDrafts.find(d=>d.path===path)?.modified))??await invoke<string>('read_vanilla_source',{path}),name:tag=>countryLabels.get(tag)??tag,variants:countryVariantLabels,label:domainLabel,editable:()=>canEdit&&capitalLoaded&&!exporting&&!stateLifecycleChanged(),applyCapital:editCountryCapital,applyColor:editCountryColor,nameEdits:()=>countryNameEdits,applyName:editCountryName,readOriginal:path=>invoke<string>('read_vanilla_source',{path}),applyCulture:editCountryCulture,listFlags:tag=>invoke<string[]>('list_country_flags',{tag}),flagInventory:loadEntityImage.flagVariants,readFlagImage:async path=>new Uint8Array(await invoke<ArrayBuffer>('read_image_source',{path})),readFlags:(tag,stem)=>invoke<number[][]>('read_country_flags',{tag,stem}),flagDraft:stem=>countryFlagDrafts.find(d=>d.stem===stem),applyFlag:editCountryFlag,restoreFlag:restoreCountryFlag,territoryRows,territorySelected:()=>[...territorySelection],setTerritorySelected,applyTerritory:editCountryTerritory,applyPolitics:editCountryPolitics,applyReference:editCountryReference,canCreate:canCreateCountry,createCountry:stageNewCountry,createdCountries:createdCountryEntries,createdCountryInput:tag=>countryDraftSlot(tag)?.[1].plan.request,canReconfigure:canReconfigureCountry,removeCountryDraft,scanDependencies:tag=>invoke<DependencyReport>('scan_country_dependencies',{tag}),canRenameOriginal:canRenameOriginalCountry,planRename:planOriginalRename,exportRename:exportOriginalRename});
 const overlay=new TransportOverlay(document.querySelector<SVGSVGElement>('#v-transport')!),overlayLegend=el('v-transport-legend');
 const overlayLayers=new Set<OverlayLayer>(),anchors=new Map<number,Point>();let overlayDirty=true,overlayDiagnostic:string[]=[];
 const overlayInput=(layer:OverlayLayer)=>el<HTMLInputElement>('v-overlay-'+layer);
 function anchor(id:number):Point|undefined{const found=anchors.get(id);if(found)return found;const p=byId.get(id);if(!p)return undefined;const point=representative(p);anchors.set(id,point);return point;}
 function stateAnchor(id:number,preferVp=false):Point|undefined{
  const e=b.states[String(id)];if(!e)return undefined;const land=e.members.map(id=>byId.get(id)).filter((p):p is Province=>!!p&&p.kind==='land');
  const vp=data.get(id)?.vp;land.sort((a,c)=>(preferVp?((vp?.get(c.id)??0)-(vp?.get(a.id)??0)):0)||c.area-a.area||a.id-c.id);return land.length?anchor(land[0].id):undefined;
 }
 function rebuildOverlay(){
  if(!overlayDirty)return;
  const model=transportModel(rails||[],anchor,b.width),vp:Marker[]=[],nodes:Marker[]=[];
  overlayDiagnostic=model.issues;
  for(const d of data.values())for(const [id,value] of d.vp){const point=anchor(id);if(point)vp.push({id,point,value,label:localized.get('VICTORY_POINTS_'+id)});}
  const seen=new Set<number>();for(const n of supply||[]){if(seen.has(n.province))continue;seen.add(n.province);const point=anchor(n.province);if(point)nodes.push({id:n.province,point,value:n.level});}
  const industry:Label[]=[];for(const [id,d] of data){if(!factoryCounts(d).visible)continue;const p=stateAnchor(id);if(p){const label=factoryLabel(id,d,p);if(label)industry.push(label);}}
  const active=capitals.filter(c=>c.state!==null&&b.states[String(c.state)]?.base_owner===c.tag);const cm=capitalMarkers(active,id=>stateAnchor(id,true),countryLabels);
  const markers=facilityMarkers(facilities(data),(id,scope)=>scope==='state'?stateAnchor(id):anchor(id));
  const sea=seaLinkPath(special||[],anchor,b.width);if(sea.omitted)overlayDiagnostic.push(sea.omitted+' special sea links omitted (missing anchor or long/wrapped link)');
  overlay.setData(model.links,nodes,vp,industry,cm,markers,sea.path);overlayDirty=false;sourceSummary();
 }
 function syncOverlayControls(){
  overlayInput('rail').disabled=rails===null;overlayInput('supply').disabled=supply===null;overlayInput('railLevels').disabled=!overlayInput('rail').checked||rails===null;overlayInput('capitals').disabled=!capitalLoaded;overlayInput('seaLinks').disabled=special===null;
  overlayLayers.clear();for(const name of OVERLAY_LAYERS){const input=overlayInput(name);if(!input.disabled&&input.checked)overlayLayers.add(name);}
  overlayLegend.hidden=!overlayLayers.size;overlayLegend.replaceChildren();
  if(overlayLayers.size){const title=document.createElement('strong');title.textContent=t('Map overlays · base data');overlayLegend.append(title);
   for(const [layer,caption] of [['rail','Railway · thickness = level; purple = conflicting levels'],['supply','Gold square · supply node'],['vp','Dark circle · victory points (larger ≥ 10)'],['cityNames','English VP names · zoom in for labels'],['railLevels','Numbers = declared rail levels'],['industry','C / M / D = civilian / military / dockyard; – absent, ? unresolved'],['capitals','Red square · base capital state of matching raw owner'],['port','Blue square · naval base N'],['airfield','Purple circle · state air base A'],['fort','Brown square · land fort F'],['coastalFort','Teal circle · coastal fort C'],['seaLinks','Blue dashed · special sea connection (schematic)']] as const){if(overlayLayers.has(layer)){const row=document.createElement('div');row.textContent=t(caption);overlayLegend.append(row);}}
   const note=document.createElement('small');note.textContent=t('Schematic links and interior province anchors, not game model positions.');overlayLegend.append(note);}
  document.querySelector('.v-layer-panel')?.dispatchEvent(new Event('map-layer-refresh'));
  schedule();
 }
 function renderOverlay(){
  renderRivers();
  try{if(overlayLayers.size)rebuildOverlay();overlay.render(view,rect.width,rect.height,overlayLayers);}
  catch(err){for(const layer of OVERLAY_LAYERS)overlayInput(layer).checked=false;overlayLayers.clear();overlayLegend.hidden=true;document.querySelector('.v-layer-panel')?.dispatchEvent(new Event('map-layer-refresh'));overlay.render(view,rect.width,rect.height,overlayLayers);overlayDiagnostic=['Overlay failed: '+String(err)];status.textContent=overlayDiagnostic[0];sourceSummary();}
 }
 for(const layer of OVERLAY_LAYERS)overlayInput(layer).addEventListener('change',syncOverlayControls);
 const label=(e:Entity)=>{const lang=language==='ko'?'korean':'english';return e.nameOverrides?.[lang]??(lang==='korean'?korean.get(e.name||''):undefined)??e.nameOverrides?.english??nameWithFallback(e.name||'',language,english,korean,sourceLabel(e.source,e.name));};
 function currentCountryDisplayNames(){const en=new Map(englishCountries),ko=new Map(koreanCountries);for(const n of countryNameEdits){if(n.language==='english')en.set(n.key,n.value);else if(n.language==='korean')ko.set(n.key,n.value);}return {en,ko};}
 let effectiveCountryDisplay={en:new Map<string,string>(),ko:new Map<string,string>()};
 function countryVariantLabels(tag:string){return countryVariants(tag,language==='ko'?'korean':'english',effectiveCountryDisplay.en,effectiveCountryDisplay.ko);}
 function refreshNames(){localized.clear();countryLabels.clear();for(const [k,v] of english)localized.set(k,v);if(language==='ko')for(const [k,v] of korean)localized.set(k,v);const {en,ko}=effectiveCountryDisplay=currentCountryDisplayNames();for(const [k,v] of en)if(/^[A-Z0-9]{3}$/.test(k))countryLabels.set(k,v);if(language==='ko')for(const [k,v] of ko)if(/^[A-Z0-9]{3}$/.test(k))countryLabels.set(k,v);for(const d of countryDraftsList())countryLabels.set(d.plan.request.tag,d.plan.request.name);for(const e of Object.values(b.states))for(const [id,names] of Object.entries(e.vpNameOverrides??{})){const value=language==='ko'?(names.korean??korean.get('VICTORY_POINTS_'+id)??names.english):names.english;if(value!==undefined)localized.set('VICTORY_POINTS_'+id,value);}overlayDirty=true;}
 function renderSources(){
  sourceList.replaceChildren();if(!inventory){sourceCount.textContent='Source inventory not loaded';return;}
  const q=sourceFilter.value.trim().toLowerCase(),category=sourceCategory.value;
  const matches=inventory.files.filter(f=>(!category||f.category===category)&&f.path.toLowerCase().includes(q));
  sourceCount.textContent=matches.length.toLocaleString()+' matching files'+(matches.length>300?' · first 300 shown; refine search':'');
  for(const file of matches.slice(0,300)){
   const button=document.createElement('button');button.type='button';button.textContent=file.path+' · '+file.bytes.toLocaleString()+' B';button.title=file.path;
   button.addEventListener('click',async()=>{
    const request=++sourceRequest;
    sourcePreview.textContent=file.path+'\n'+file.bytes.toLocaleString()+' bytes\n'+(file.text?'Reading…':'Binary asset indexed; vector decoding/inspection not yet implemented.');
    if(!file.text)return;
    try{const draft=currentTransport.get(file.path as TransportPath);const raw=draft??await invoke<string>('read_vanilla_source',{path:file.path});if(request!==sourceRequest)return;sourcePreview.textContent=(draft!==undefined&&draft!==originalTransport.get(file.path as TransportPath)?'[Session draft]\n':'')+raw.slice(0,120000)+(raw.length>120000?'\n\n[Preview truncated; original file unchanged]':'');}
    catch(err){if(request===sourceRequest)sourcePreview.textContent=String(err);}
   });sourceList.append(button);
  }
 }
 const sourceDetails=document.createElement('details'),sourceDetailsHeading=document.createElement('summary'),sourceDetailsBody=document.createElement('pre');sourceDetailsBody.style.whiteSpace='pre-wrap';sourceDetails.hidden=true;sourceDetails.append(sourceDetailsHeading,sourceDetailsBody);sourceStatus.after(sourceDetails);
 function sourceSummary(){
  if(!inventory)return;
  const issues=[...inventory.missing.map(p=>t('Missing directory')+': '+p),...inventory.warnings,...sourceIssues,...overlayDiagnostic,...envErrors];
  sourceStatus.textContent=t('Indexed source files')+': '+inventory.files.length.toLocaleString()+(issues.length?' · ⚠ '+t('Source diagnostics')+' '+issues.length:'');
  sourceDetails.hidden=false;sourceDetailsHeading.textContent=t('Source details')+(issues.length?' · ⚠ '+issues.length:'');
  const counts:[string,number|undefined][]=[['Railway definitions',rails?.length],['Supply records',supply?.length],['Special adjacencies',special?.length],['Map names',localized.size],['Definition blocks',[...catalog.values()].reduce((n,v)=>n+v.length,0)],['Capital declarations',capitalLoaded?capitals.filter(c=>c.state!==null).length:undefined],['Placement rows',placementLoaded?[...placementsByState.values()].reduce((n,v)=>n+v.length,0):undefined]];
  const lines=counts.map(([key,value])=>t(key)+': '+(value===undefined?t('Not loaded'):value.toLocaleString()));
  if(verifiedPixels)lines.push(t('Exact province pixels verified')+': '+verifiedPixels.toLocaleString());
  if(riverAudit){const a=riverAudit;lines.push(t('River spatial audit')+': '+a.total.cells.toLocaleString()+' '+t('River cells'),t('Interior river cells')+': '+a.total.interior,t('Boundary-contact river cells')+': '+a.total.boundary,t('Cross-province river links')+': '+a.total.transitions,t('Boundary-following river links')+': '+a.total.following,t('Planar four-neighbor components')+': '+a.components,t('Isolated river cells')+': '+a.isolated,t('Cyclic components')+': '+a.cyclicComponents,t('Four-province corners')+': '+a.fourProvinceCorners);}
  if(issues.length)lines.push('',t('Source diagnostics')+' ('+issues.length+')',...issues);
  sourceDetailsBody.textContent=lines.join('\n');
 }
 sourceButton.addEventListener('click',()=>{renderSources();sourceDialog.showModal();});
 el('v-source-close').addEventListener('click',()=>sourceDialog.close());sourceFilter.addEventListener('input',renderSources);sourceCategory.addEventListener('change',renderSources);
 async function loadSources(){
  if(!local||!isTauri()){sourceStatus.textContent='Local sources require Load vanilla on desktop; manual bundles contain base map only.';return;}
  sourceStatus.textContent='Indexing local map sources…';
  try{
   inventory=await invoke<Inventory>('list_vanilla_sources');
   const categories=['',...new Set(inventory.files.map(f=>f.category))];
   for(const category of categories){const o=document.createElement('option');o.value=category;o.textContent=t(category||'All sources');sourceCategory.append(o);}
   sourceSummary();renderSources();
   const ids=new Set(b.provinces.map(p=>p.id));
   const required=['map/railways.txt','map/supply_nodes.txt','map/adjacencies.csv','map/adjacency_rules.txt','map/buildings.txt','map/continent.txt'];
   for(const p of required)if(!inventory.files.some(f=>f.path===p))sourceIssues.push('Missing '+p);
   const chosen=inventory.files.filter(f=>required.includes(f.path)||catalogSpec(f.path)!==undefined||stateNameLanguage(f.path)!==undefined||victoryNameLanguage(f.path)!==undefined||regionNameLanguage(f.path)!==undefined||(f.path.startsWith('common/country_tags/')&&f.path.endsWith('.txt'))||displayCountryFile(f.path)!==undefined||(/^localisation\/(?:english|korean)\/(?:state_names|strategic_region_names|victory_points)_l_(?:english|korean)\.yml$/i.test(f.path)));
   let resourceCatalogFailed=false,buildingCatalogFailed=false,categoryCatalogFailed=false,tagCatalogFailed=false;
   const tagSources:TagSource[]=[];
   for(const file of chosen){
    try{
     const raw=await invoke<string>('read_vanilla_source',{path:file.path});
     if(TRANSPORT_PATHS.includes(file.path as TransportPath)){const path=file.path as TransportPath;originalTransport.set(path,raw);currentTransport.set(path,raw);}
     if(file.path===required[0]){const parsed=parseRailways(raw,ids);rails=parsed.records;railByProvince=railIndex(rails);transportParseIssues ||= parsed.issues.length>0;sourceIssues.push(...parsed.issues);}
     else if(file.path===required[1]){const parsed=parseSupply(raw,ids);supply=parsed.records;transportParseIssues ||= parsed.issues.length>0;for(const r of supply){const list=supplyByProvince.get(r.province)||[];list.push(r);supplyByProvince.set(r.province,list);}sourceIssues.push(...parsed.issues);}
     else if(file.path===required[2]){const parsed=parseAdjacencies(raw,ids);special=parsed.records;transportParseIssues ||= parsed.issues.length>0;for(const r of special)for(const id of new Set([r.from,r.to,...(r.through===null?[]:[r.through])])){const list=specialByProvince.get(id)||[];list.push(r);specialByProvince.set(id,list);}sourceIssues.push(...parsed.issues);}
     else if(file.path===required[3]){catalog.set('Adjacency rules',definitions(raw,file.path));}
     else if(file.path===required[4]){const parsed=parsePlacements(raw,new Set(Object.values(b.states).map(s=>s.id)));for(const r of parsed.records){const list=placementsByState.get(r.state)||[];list.push(r);placementsByState.set(r.state,list);}placementLoaded=true;sourceIssues.push(...parsed.issues);}
     else if(file.path===required[5])continentLabels=continentNames(raw);
     else if(file.path.startsWith('common/country_tags/'))tagSources.push({path:file.path,raw});
     else if(file.path.startsWith('localisation/')){const lang=stateNameLanguage(file.path);if(lang)stateNameCatalogs.set(lang,parseStateNames(raw,lang));const vpLang=victoryNameLanguage(file.path);if(vpLang)vpNameCatalogs.set(vpLang,parseStateNames(raw,vpLang,'VICTORY_POINTS'));const regionLang=regionNameLanguage(file.path);if(regionLang)regionNameCatalogs.set(regionLang,parseStateNames(raw,regionLang,'STRATEGICREGION'));if(!file.path.startsWith('localisation/korean/')&&!file.path.startsWith('localisation/english/'))continue;const ko=file.path.startsWith('localisation/korean/');const target=ko?korean:english;for(const [k,v] of names(raw))target.set(k,v);const countryLang=displayCountryFile(file.path);if(countryLang)countryNameSources[countryLang].push(raw);}
     else{const wrapper=catalogSpec(file.path);if(wrapper!==undefined){const records=definitions(raw,file.path,wrapper??undefined),list=catalog.get(file.category)||[];list.push(...records);catalog.set(file.category,list);}}
    }catch(err){if(file.path.startsWith('common/resources/'))resourceCatalogFailed=true;if(file.path.startsWith('common/buildings/'))buildingCatalogFailed=true;if(file.path.startsWith('common/state_category/'))categoryCatalogFailed=true;if(file.path.startsWith('common/country_tags/'))tagCatalogFailed=true;sourceIssues.push(file.path+': '+String(err));}
   }
   resourceCatalogReady=!resourceCatalogFailed&&resourceKeys(catalog.get('Resources')??[]).length>0;
   buildingCatalogReady=!buildingCatalogFailed&&(stateBuildingCatalog(catalog.get('Buildings')??[]).length>0||provinceBuildingCatalog(catalog.get('Buildings')??[]).length>0);
   categoryCatalogReady=!categoryCatalogFailed&&stateCategories(catalog.get('State categories')??[]).length>0;
   if(!tagCatalogFailed)try{politicalTags=countryTags(tagSources,new Set(inventory.files.map(f=>f.path.toLowerCase())));}catch(err){sourceIssues.push('Country tag catalog: '+String(err));}
   ensureResourceMetrics();ensureBuildingMetrics();
   englishCountries=literalDisplayNames(countryNameSources.english,'english');koreanCountries=literalDisplayNames(countryNameSources.korean,'korean');countryNameSources.english.length=countryNameSources.korean.length=0;
   refreshNames();syncOverlayControls();sourceSummary();select(selected);
   const countryFiles=inventory.files.filter(f=>f.path.startsWith('history/countries/')&&f.path.endsWith('.txt'));
   const stateIds=new Set(Object.values(b.states).map(s=>s.id));
   for(let i=0;i<countryFiles.length;i+=12){const batch=await Promise.all(countryFiles.slice(i,i+12).map(async f=>{try{return capitalDefinition(await invoke<string>('read_vanilla_source',{path:f.path}),f.path,stateIds);}catch(err){sourceIssues.push(f.path+': '+String(err));return null;}}));for(const c of batch)if(c){capitals.push(c);if(c.issue)sourceIssues.push(c.source+': '+c.issue);}}
   capitalLoaded=countryFiles.length>0;overlayDirty=true;syncOverlayControls();sourceSummary();select(selected);
  }catch(err){sourceStatus.textContent=t('Source inventory failed');sourceDetails.hidden=false;sourceDetailsHeading.textContent=t('Source diagnostics');sourceDetailsBody.textContent=String(err);}
 }
 const edits=new SessionJournal();
 let rasterGrid:Grid|null=null,rasterDraft:RasterDraft=new Map(),rasterBusy=false,geometryDirty=false;
 const originalGeometry=new Map<number,Geometry>(b.provinces.map(p=>[p.id,{id:p.id,path:p.path,area:p.area}])),originalInterfaces=b.boundaries.slice();
 let changedGeometryIds=new Set<number>(),identityDirty=false;
 type NewProvinceSession={previous?:NewProvinceSession;plan:SplitPlan;province:Province;source:Province;beforeState:Entity;afterState:Entity;beforeRegion:Entity;afterRegion:Entity;draft:RasterDraft;geometry:ReturnType<typeof rebuildRasterGeometry>};
 let newProvince:NewProvinceSession|undefined;
 function splitSessions(last=newProvince):NewProvinceSession[]{const result:NewProvinceSession[]=[];for(let s=last;s;s=s.previous)result.unshift(s);return result;}
 function splitPlans(){return splitSessions().map(s=>s.plan);}
 function splitBaseline(){return b.provinces.filter(p=>originalGeometry.has(p.id)).map(p=>({...p,...originalDefinitions.get(p.id)!,area:originalGeometry.get(p.id)!.area}));}
 function splitRegionChanged(){
  const plans=splitPlans();return Object.values(b.regions).some(e=>{const original=originalRegions.get(e.id);const expected=original?[...original.members,...plans.filter(p=>p.region===e.id).map(p=>p.id)]:[];return !original||e.members.length!==expected.length||expected.some((p,i)=>e.members[i]!==p);})||[...originalRegions.keys()].some(id=>!b.regions[String(id)]);
 }
 function splitBlocked(p:Province){return !!mergedProvince||!originalGeometry.has(p.id)||splitPlans().length>=32||(!newProvince&&rasterDraft.size>0)||splitRegionChanged()||transportChanges().length>0||placementChanges().length>0;}
 type MergeSession={plan:MergePlan;source:Province;target:Province;beforeState:Entity;afterState:Entity;beforeRegion:Entity;afterRegion:Entity;draft:RasterDraft;geometry:ReturnType<typeof rebuildRasterGeometry>;index:number;definition:ProvinceProperties};
 let mergedProvince:MergeSession|undefined;
 const rasterLand=new Set(b.provinces.filter(p=>p.kind==='land').map(p=>p.id)),rasterAreas=new Map(b.provinces.map(p=>[p.id,p.area]));
 const undoBtn=el<HTMLButtonElement>('v-undo'),redoBtn=el<HTMLButtonElement>('v-redo'),exportBtn=el<HTMLButtonElement>('v-export');
 const exportDialog=el<HTMLDialogElement>('v-export-dialog'),exportPreview=el('v-export-preview'),exportStatus=el('v-export-status'),exportConfirm=el<HTMLButtonElement>('v-export-confirm'),exportClose=el<HTMLButtonElement>('v-export-close');
 let exporting=false;
 const exportPackages=el<HTMLButtonElement>('v-export-packages'),exportResult=el<HTMLButtonElement>('v-export-result'),exportDetails=el<HTMLDetailsElement>('v-export-details'),exportSummary=el('v-export-summary');
 exportPackages.hidden=!local||!isTauri();
 const assetButton=el<HTMLButtonElement>('v-assets');assetButton.hidden=!local||!isTauri();
 mountAssetBrowser(assetButton,{label:t,list:()=>invoke('list_image_sources'),read:path=>invoke('read_image_source',{path}),sprites:()=>invoke('list_sprite_sources'),readSprite:path=>invoke('read_sprite_source',{path}),canStage:()=>canEdit&&!edits.isInvalid&&!exporting&&!envBusy&&!rasterBusy&&!projectSaving,stageGfx,gfxDrafts:()=>gfxEdits,removeGfx:name=>{if(!canEdit||edits.isInvalid||exporting||envBusy||rasterBusy||projectSaving)throw Error('GFX editing unavailable');assertGfxRemovable(contentEdits,name);const after=gfxEdits.filter(d=>d.name!==name);if(after.length!==gfxEdits.length&&edits.commit([{id:1,before:gfxEdits,after}],applyGfxDraft))refreshAfterTransaction();},canExport:()=>canEdit&&!exporting&&!envBusy&&!rasterBusy&&!hasSessionChanges(),exportGfx:async(name,texture,expected,replacement)=>{if(!canEdit||exporting||envBusy||rasterBusy||hasSessionChanges())throw Error('Separate GFX export requires an unchanged editable session');return replacement?invoke<string>('export_generic_gfx_replacement',{name,texture,expected,...replacement}):invoke<string>('export_generic_gfx',{name,texture,expected});}});
 const packageBrowser=mountExportBrowser(exportPackages,{label:t,list:()=>invoke('list_export_packages'),verify:id=>invoke('verify_export_package',{id})});
 let lastExportId:string|undefined,exportReviewRaw:string|undefined;
 exportResult.addEventListener('click',()=>{if(!lastExportId||exporting)return;exportDialog.close();packageBrowser.open(lastExportId);});
 function applyCountryColor(entries:readonly EditReplacement<ColorDraft|undefined>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryColorDraft:undefined,entry=>{
   if(entry.id!==1)throw Error('Invalid color transaction');
   const tags=new Set([...(entry.before?.edits??[]),...(entry.after?.edits??[])].filter(e=>e.field==='color').map(e=>e.tag));
   return {draft:entry.after,colors:[...tags].map(tag=>({tag,value:entry.after?.edits.find(e=>e.tag===tag&&e.field==='color')?.value??originalCountryColors[tag]}))};
  });
  for(const r of ready){countryColorDraft=r.draft;for(const {tag,value} of r.colors){if(value===undefined)delete b.country_colors[tag];else b.country_colors[tag]=value;}}
 }
 function applyCountryNames(entries:readonly EditReplacement<CountryNameEdit[]>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryNameEdits:undefined,entry=>{if(entry.id!==1)throw Error('Invalid country name transaction');return entry.after;});
  for(const next of ready)countryNameEdits=next;
 }
 function territoryRows():TerritoryRow[]{
  return Object.values(b.states).sort((a,z)=>a.id-z.id).map(e=>{const d=data.get(e.id);return {id:e.id,name:label(e),owner:e.base_owner,controllers:d?.controllers??[],cores:d?.cores??[],claims:d?.claims??[],lossy:e.lossy_utf8};});
 }
 function setTerritorySelected(ids:number[]){
  if(ids.some(id=>!b.states[String(id)]))throw Error('Stale state selection');
  territorySelection.clear();for(const id of ids)territorySelection.add(id);
  select(selected);
 }
 function editCountryTerritory(tag:string,ids:readonly number[],action:TerritoryAction):number{
  if(!canEdit||exporting||envBusy||rasterBusy||!capitalLoaded)throw Error('Territory editing unavailable');
  const plan=planTerritory(Object.values(b.states),ids,tag,effectiveCountryTags(),action);
  const batch=plan.map(({id,before,raw})=>{
   const parsed=directFields(raw,id);
   const after={...before,...parsed,raw,base_owner:action==='owner'?parsed.history.find(f=>f.key==='owner')?.value??null:before.base_owner};
   return {id,before,after};
  });
  if(!batch.length)return 0;
  if(action==='owner'){
   const changed=new Set(batch.map(e=>e.id));
   const affected=capitals.filter(c=>c.state!==null&&changed.has(c.state)&&c.tag!==tag);
   if(affected.length&&!window.confirm(t('Ownership changes affect declared capitals. Review national history separately. Continue?')+'\n'+affected.map(c=>c.tag+' · '+c.state).join('\n')))throw Error('Territory transaction cancelled');
  }
  if(edits.commit<Entity|undefined>(batch,applyReplacements)){refreshAfterTransaction();return batch.length;}
  return 0;
 }
 function applyCountryFlags(entries:readonly EditReplacement<FlagSet[]>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryFlagDrafts:undefined,entry=>{if(entry.id!==1)throw Error('Invalid flag transaction');return entry.after;});
  for(const next of ready)countryFlagDrafts=next;
 }
 function editCountryFlag(tag:string,stem:string,original:number[][],current:number[][],modified:number[][]){
  if(!canEdit||exporting||!politicalTags.includes(tag))throw Error('Unresolved country tag');
  const previous=countryFlagDrafts.find(d=>d.stem===stem);
  const draft=flagDraft(tag,stem,original,current,previous,modified);
  if(!draft&&!previous||draft&&previous&&sameFlagBytes(draft.modified,previous.modified))return;
  const before=countryFlagDrafts,after=before.filter(d=>d.stem!==stem);if(draft)after.push(draft);
  if(edits.commit([{id:1,before,after}],applyCountryFlags))refreshAfterTransaction();
 }
 function restoreCountryFlag(stem:string){
  if(!canEdit||exporting)return;const before=countryFlagDrafts,after=before.filter(d=>d.stem!==stem);
  if(before.length!==after.length&&edits.commit([{id:1,before,after}],applyCountryFlags))refreshAfterTransaction();
 }
 function applyCountryCultures(entries:readonly EditReplacement<CultureDraft[]>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryCultureDrafts:undefined,entry=>{if(entry.id!==1)throw Error('Invalid country culture transaction');return entry.after;});
  for(const next of ready)countryCultureDrafts=next;
 }
 function editCountryCulture(entry:CountryEntry,raw:string,change:CultureChange,catalog:CultureCatalog){
  if(!canEdit||exporting||!politicalTags.includes(entry.tag)||!entry.definition)throw Error('Unresolved country tag');
  const previous=countryCultureDrafts.find(d=>d.path===entry.definition);
  const draft=cultureDraft(entry,raw,previous,change,catalog);
  if(previous?.modified===draft?.modified)return;
  const before=countryCultureDrafts,after=before.filter(d=>d.path!==entry.definition);if(draft)after.push(draft);
  if(edits.commit([{id:1,before,after}],applyCountryCultures))refreshAfterTransaction();
 }
 function editCountryName(entry:CountryEntry,edit:CountryNameEdit){
  if(!canEdit||exporting||entry.issues.length||entry.tag!==edit.tag||!politicalTags.includes(edit.tag))throw Error('Unresolved country tag');
  const existing=countryNameEdits.find(e=>e.language===edit.language&&e.key===edit.key);
  if((existing?.value??edit.original)===edit.value)return;
  const before=countryNameEdits,after=countryNameDraft(before,edit);
  if(edits.commit([{id:1,before,after}],applyCountryNames))refreshAfterTransaction();
 }
 function editCountryColor(entry:CountryEntry,raw:string,field:ColorField,value:string){
  if(!canEdit||exporting||entry.issues.length||!entry.definition||!politicalTags.includes(entry.tag))throw Error('Unresolved country tag');
  if(countryColorDraft&&countryColorDraft.modified!==raw)throw Error('Stale country color draft');
  if(countryColor(raw,entry.tag,field)===value)return;
  const before=countryColorDraft,after=colorDraft(raw,before,{tag:entry.tag,field,value});
  if(edits.commit([{id:1,before,after}],applyCountryColor))refreshAfterTransaction();
 }
 async function planOriginalRename(oldTag:string,newTag:string,retainedIds:string[]=[]):Promise<NativeRenamePreview>{
  if(!canRenameOriginalCountry()||!politicalTags.includes(oldTag)||politicalTags.includes(newTag))throw Error('Rename requires an unchanged original country session');
  exporting=true;refreshEditButtons();try{return await invoke<NativeRenamePreview>('plan_country_rename',{oldTag,newTag,retainedIds});}finally{exporting=false;refreshEditButtons();}
 }
 async function exportOriginalRename(oldTag:string,newTag:string,digest:string,retainedIds:string[]=[]):Promise<string>{
  if(!canRenameOriginalCountry()||!politicalTags.includes(oldTag)||politicalTags.includes(newTag))throw Error('Rename requires an unchanged original country session');
  exporting=true;refreshEditButtons();try{return await invoke<string>('export_country_rename',{oldTag,newTag,digest,retainedIds});}finally{exporting=false;refreshEditButtons();}
 }
 function canRenameOriginalCountry(){return canEdit&&capitalLoaded&&!exporting&&!envBusy&&!rasterBusy&&!hasSessionChanges()&&!newProvince&&!mergedProvince;}
 function canCreateCountry(){return canEdit&&capitalLoaded&&!exporting&&!envBusy&&!rasterBusy&&createdCountries.size<100&&!hasSessionChanges(true)&&!newProvince&&!mergedProvince;}
 function canReconfigureCountry(){return createdCountries.size>0&&canEdit&&capitalLoaded&&!exporting&&!envBusy&&!rasterBusy&&!stateLifecycleChanged()&&!newProvince&&!mergedProvince;}
 function createdCountryEntries():CountryEntry[]{return countryDraftsList().map(d=>{const r=d.plan.request,p=creationPaths(r);return {tag:r.tag,registration:'normal',tagPath:p.tagPath,definition:p.definition,history:p.history,sharedWith:[],issues:[]};});}
 function applyNewCountry(entries:readonly EditReplacement<CreatedCountry|undefined>[]){
  const ready=prepareReplacements(entries,id=>createdCountries.get(id),e=>e);
  if(ready.length!==1)throw Error('Invalid country creation transaction');
  const {id,before,after}=ready[0];
  const others=countryDraftsList().filter(d=>d!==before);validateCountryBatch([...others,...(after?[after]:[])].map(d=>d.plan));if(!before&&!after)throw Error('Invalid country lifecycle');
  const oldTag=before?.plan.request.tag,newTag=after?.plan.request.tag;
  if(before)validateGeneratedRecruitmentBaseline(countryReferenceDrafts,oldTag!,after?.plan.texts);
  if(characterDrafts.length)validateCharacterDrafts(effectiveCharacterSourceIds([...others,...(after?[after]:[])]),characterDrafts,effectiveLeaderTypes(),effectiveAdvisorTraits(),effectiveUnitCatalog(),loadedAdvisorSlots,loadedScientists,loadedFocusIds);
  draftTagTransition(oldTag,newTag,[...politicalTags,...Object.keys(b.country_colors),...capitals.map(c=>c.tag)]);
  const next=new Set(after?creationTransfers(after.plan.request).map(s=>s.id):[]);
  if(before&&(capitals.indexOf(before.capital)<0||b.country_colors[before.plan.request.tag]!==before.plan.request.color))throw Error('Stale country projection');
  if(after&&capitals.some(c=>c!==before?.capital&&c.state!==null&&next.has(c.state)))throw Error('Territory contains another declared capital');
  const nextProjection=new Map<number,Entity>();
  for(const [stateId,{raw,owner}] of composeCountryStates([...others,...(after?[after]:[])].map(d=>d.plan))){const original=originalStates.get(stateId);if(!original)throw Error('Missing state baseline');const current=countryStateProjection.get(stateId);nextProjection.set(stateId,current?.raw===raw&&current.base_owner===owner?current:{...original,...directFields(raw,stateId),raw,base_owner:owner});}
  const rows=(projection:Map<number,Entity>)=>[...projection].map(([stateId,after])=>({before:originalStates.get(stateId)!,after}));
  const batch=draftTerritoryChanges(rows(countryStateProjection),rows(nextProjection),id=>b.states[String(id)]);
  if(oldTag&&oldTag!==newTag){if(characterDrafts.some(d=>d.runtime&&(d.runtime.from===oldTag||d.runtime.kind==='transfer'&&d.runtime.target===oldTag)))throw Error('Country is referenced by character runtime events');if(ideologyIcons.some(icon=>icon.tag===oldTag))throw Error('Country is referenced by ideology icons; remove them before deleting or renaming');const proposed=new Map(batch.map(e=>[e.id,e.after]));const remaining=Object.values(b.states).map(e=>proposed.get(e.id)??e);const refs=dependentStateIds(oldTag,remaining);if(refs.length)throw Error('Country is still referenced by state(s): '+refs.join(', ')+'. Remove references before deleting or renaming.');}
  applyReplacements(batch,true);countryStateProjection=nextProjection;
  if(before){capitals.splice(capitals.indexOf(before.capital),1);delete b.country_colors[before.plan.request.tag];}
  if(after){b.country_colors[after.plan.request.tag]=after.plan.request.color;capitals.push(after.capital);}
  if(after)createdCountries.set(id,after);else createdCountries.delete(id);overlayDirty=true;bordersDirty=true;
 }
 function removeCountryDraft(tag:string){
  const slot=countryDraftSlot(tag);if(!slot||!canReconfigureCountry())throw Error('New country draft unavailable');
  if(edits.commit<CreatedCountry|undefined>([{id:slot[0],before:slot[1],after:undefined}],applyNewCountry))refreshAfterTransaction();
 }
 async function stageNewCountry(input:CountryCreate,previousTag?:string):Promise<void>{
  const slot=countryDraftSlot(previousTag),previous=slot?.[1];
  if(previousTag!==undefined&&!slot)throw Error('Stale country draft');
  const id=slot?.[0]??nextCountryDraftId;
  if(previous?(!canReconfigureCountry()||previous.plan.request.template!==input.template):!canCreateCountry())throw Error('Invalid country creation or reconfiguration session');
  draftTagTransition(previous?.plan.request.tag,input.tag,[...politicalTags,...Object.keys(b.country_colors),...capitals.map(c=>c.tag)]);
  const ids=input.dormant?[]:validateTerritoryIds(input.capital,input.stateIds??[input.capital]);
  const e=originalStates.get(input.capital);
  const valid=validateCountryCreate(input,politicalTags,e?{id:e.id,owner:e.base_owner,lossy:e.lossy_utf8}:undefined);
  const settings=validateCountrySettings(input.settings??DEFAULT_COUNTRY_SETTINGS);
  const old=countryStateProjection;
  const coreIds=validatePoliticalIds(input.coreIds??ids),claimIds=validatePoliticalIds(input.claimIds??[]);
  const editIds=[...new Set([...ids,...coreIds,...claimIds])];
  const originals=editIds.map(id=>{const state=originalStates.get(id);
   if(!state||state.lossy_utf8||!state.base_owner||!politicalTags.includes(state.base_owner)||b.states[String(id)]!==(old.get(id)??state))throw Error('Stale, unowned or edited territory state: '+id);
   return state;
  });
  if(capitals.some(c=>c!==previous?.capital&&c.state!==null&&ids.includes(c.state))||!previous&&Object.prototype.hasOwnProperty.call(b.country_colors,valid.tag))throw Error('Capital or color identity already exists');
  if(!e||!e.base_owner)throw Error('Missing capital source');
  const request:CountryCreateRequest={...valid,stateIds:ids,coreIds,claimIds,settings,stateSource:e.source,stateOriginal:e.raw,owner:e.base_owner,additionalStates:originals.filter(s=>ids.includes(s.id)&&s.id!==e.id).map(s=>({id:s.id,stateSource:s.source,stateOriginal:s.raw,owner:s.base_owner!})),politicalStates:originals.filter(s=>!ids.includes(s.id)).map(s=>({id:s.id,stateSource:s.source,stateOriginal:s.raw,owner:s.base_owner!}))};
  exporting=true;refreshEditButtons();
  try{
   const plan=validateCreationTexts(request,await invoke<unknown>('plan_new_country',{request,ideologyDrafts}));
   if(createdCountries.get(id)!==previous||!previous&&hasSessionChanges(true)||originals.some(s=>b.states[String(s.id)]!==(old.get(s.id)??s)))throw Error('Session changed while preparing country');
   if(previous&&JSON.stringify(plan)===JSON.stringify(previous.plan))return;
   const states=originals.map(before=>{const raw=plan.texts[before.source],parsed=directFields(raw,before.id),prior=directFields(before.raw,before.id);
    const owner=ids.includes(before.id)?request.tag:before.base_owner;
    if(parsed.history.filter(f=>f.key==='owner').length!==1||parsed.history.find(f=>f.key==='owner')?.value!==owner||parsed.history.some(f=>f.key==='add_core_of'&&f.value===request.tag)!==coreIds.includes(before.id)||parsed.history.some(f=>f.key==='add_claim_by'&&f.value===request.tag)!==claimIds.includes(before.id)||parsed.fields.find(f=>f.key==='provinces')?.value!==prior.fields.find(f=>f.key==='provinces')?.value)throw Error('Invalid prepared state political edit: '+before.id);
    const after:Entity={...before,...parsed,raw,base_owner:owner};return {before,after};
   });
   const paths=creationPaths(request),capital=capitalDefinition(plan.texts[paths.history],paths.history,new Set(Object.values(b.states).map(s=>s.id)));
   if(capital.tag!==request.tag||capital.state!==request.capital)throw Error('Invalid prepared capital');
   const draft:CreatedCountry={plan,states,capital};
   validateCountryBatch([...countryDraftsList().filter(d=>d!==previous).map(d=>d.plan),plan]);
   if(edits.commit<CreatedCountry|undefined>([{id,before:previous,after:draft}],applyNewCountry)){if(!slot)nextCountryDraftId++;refreshAfterTransaction();}
  }finally{exporting=false;refreshEditButtons();}
 }
 function politicalCountryHistory(path:string):string|undefined{
  const capital=countryDrafts.get(path),politics=countryPoliticsDrafts.find(d=>d.path===path);
  if(!politics)return capital?.modified;if(!capital)return politics.modified;
  if(capital.original!==politics.original)throw Error('Conflicting country history baselines');
  const known=new Set<string>();for(const change of politics.changes){if(change.field==='ruling_party'){const old=politicsValue(capital.modified,'ruling_party',change.date);if(old)known.add(old);known.add(change.value);}}
  for(const change of politics.changes)if(change.field==='set_popularities')for(const e of popularityEntries(change.value))known.add(e.key);
  return patchPolitics(capital.modified,politics.changes,known);
 }
 function effectiveCountryHistory(path:string):string|undefined{
  const generated=countryDraftsList().find(d=>Object.prototype.hasOwnProperty.call(d.plan.texts,path))?.plan.texts[path];
  const base=politicalCountryHistory(path),refs=countryReferenceDrafts.find(d=>d.path===path);
  if(generated!==undefined&&refs){if(generated!==refs.original)throw Error('Stale generated country history');return patchInitialReferences(generated,refs.changes);}
  if(!refs)return base;
  if(base===undefined)return refs.modified;
  const original=countryDrafts.get(path)?.original??countryPoliticsDrafts.find(d=>d.path===path)?.original;
  if(original!==refs.original)throw Error('Conflicting country history baselines');
  return patchInitialReferences(base,refs.changes);
 }
 function applyCountryReferences(entries:readonly EditReplacement<RefDraft[]>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryReferenceDrafts:undefined,entry=>{if(entry.id!==1)throw Error('Invalid reference transaction');return entry.after;});
  for(const next of ready){validateIndependentRecruitments(characterDrafts,next);countryReferenceDrafts=next;}
 }
 function editCountryReference(entry:CountryEntry,raw:string,change:RefChange,catalog:ReadonlyMap<string,string>){
  const created=countryDraftSlot(entry.tag)?.[1];
  if(!canEdit||exporting||entry.issues.length||!entry.history||(!created&&!politicalTags.includes(entry.tag)))throw Error('Unresolved country history');
  if(created&&(change.kind!=='recruit_character'||!characterDrafts.some(d=>d.id===change.key)||creationPaths(created.plan.request).history!==entry.history))throw Error('New country supports independent character recruitment only');
  const path=entry.history,previous=countryReferenceDrafts.find(d=>d.path===path),effective=effectiveCountryHistory(path);
  if(effective!==undefined&&effective!==raw)throw Error('Stale country history selection');
  const original=previous?.original??created?.plan.texts[path]??countryDrafts.get(path)?.original??countryPoliticsDrafts.find(d=>d.path===path)?.original??raw;
  const draft=referenceDraft(entry.tag,path,original,previous?.modified??original,previous,change,catalog);
  if(draft?.modified===previous?.modified)return;
  const before=countryReferenceDrafts,after=before.filter(d=>d.path!==path);if(draft)after.push(draft);
  if(edits.commit([{id:1,before,after}],applyCountryReferences))refreshAfterTransaction();
 }
 function applyCountryPolitics(entries:readonly EditReplacement<PoliticsDraft[]>[]){
  const ready=prepareReplacements(entries,id=>id===1?countryPoliticsDrafts:undefined,entry=>{if(entry.id!==1)throw Error('Invalid country politics transaction');return entry.after;});
  for(const next of ready)countryPoliticsDrafts=next;
 }
 function editCountryPolitics(entry:CountryEntry,raw:string,change:PoliticsChange,ideologies:ReadonlySet<string>){
  if(!canEdit||exporting||entry.issues.length||!entry.history||!politicalTags.includes(entry.tag))throw Error('Unresolved country history');
  const capital=countryDrafts.get(entry.history),previous=countryPoliticsDrafts.find(d=>d.path===entry.history);
  const effective=effectiveCountryHistory(entry.history);if(effective!==undefined&&raw!==effective)throw Error('Stale country history selection');
  const original=previous?.original??capital?.original??countryReferenceDrafts.find(d=>d.path===entry.history)?.original??raw,current=previous?.modified??original;
  const draft=politicsDraft(entry.tag,entry.history,original,current,previous,change,ideologies);
  if(draft?.modified===previous?.modified)return;
  const before=countryPoliticsDrafts,after=before.filter(d=>d.path!==entry.history);if(draft)after.push(draft);
  if(edits.commit([{id:1,before,after}],applyCountryPolitics))refreshAfterTransaction();
 }
 function countryChanges(){return [...countryDrafts.values()];}
 function stateLifecycleChanged(){return Object.keys(b.states).length!==originalStates.size||Object.values(b.states).some(e=>!originalStates.has(e.id));}
 function applyCountryCapital(entries:readonly EditReplacement<CountryCapitalChange|undefined>[]){
  const ready=prepareReplacements(entries,id=>{const c=capitals[id-1];return c?countryDrafts.get(c.source):undefined;},entry=>{
   const c=capitals[entry.id-1],d=entry.after??entry.before;
   if(!c||!d||d.path!==c.source||d.tag!==c.tag)throw Error('Invalid country history transaction');
   const projection=capitalDefinition(entry.after?.modified??d.original,c.source,new Set(Object.values(b.states).map(s=>s.id)));
   if(projection.tag!==c.tag||projection.state===null)throw Error('Unresolved capital state');
   return {id:entry.id,projection,after:entry.after};
  });
  for(const {id,projection,after} of ready){if(after)countryDrafts.set(projection.source,after);else countryDrafts.delete(projection.source);capitals[id-1]=projection;}
  overlayDirty=true;
 }
 function editCountryCapital(entry:CountryEntry,raw:string,state:number){
  if(!canEdit||!capitalLoaded||exporting||stateLifecycleChanged()||!entry.history)throw Error('Capital editing requires original state identities');
  if(countryDraftSlot(entry.tag)||reservedCountryState(state))throw Error('New country capital is reserved until lifecycle editing is supported');
  const index=capitals.findIndex(c=>c.source===entry.history&&c.tag===entry.tag);
  if(index<0||capitals[index].state===null||capitals.filter(c=>c.tag===entry.tag).length!==1)throw Error('Existing unique resolved capital required');
  const before=countryDrafts.get(entry.history);
  const effective=effectiveCountryHistory(entry.history);if(effective!==undefined&&effective!==raw)throw Error('Stale country history selection');
  const capitalRaw=before?.modified??countryPoliticsDrafts.find(d=>d.path===entry.history)?.original??countryReferenceDrafts.find(d=>d.path===entry.history)?.original??raw;
  if(before?.state===state)return;
  const after=capitalDraft(entry,capitalRaw,before,state,new Set(Object.values(b.states).map(s=>s.id)));
  if(edits.commit([{id:index+1,before,after}],applyCountryCapital))refreshAfterTransaction();
 }
 function changedStates(){return Object.values(b.states).filter(e=>e.raw!==originalStates.get(e.id)?.raw||nameEntries(e.nameOverrides).length>0||Object.values(e.vpNameOverrides??{}).some(n=>nameEntries(n).length>0));}
 function deletedStates(){return [...originalStates.values()].filter(e=>!b.states[String(e.id)]);}
 function regionChanges(){
  const current=Object.values(b.regions).flatMap(e=>{const original=originalRegions.get(e.id);const names=nameEntries(e.nameOverrides);return e.raw!==original?.raw||names.length?[{source:e.source,region_id:e.id,original:original?.raw??'',modified:e.raw,new_file:!original,deleted:false,names}]:[];});
  return [...current,...[...originalRegions.values()].filter(e=>!b.regions[String(e.id)]).map(e=>({source:e.source,region_id:e.id,original:e.raw,modified:'',new_file:false,deleted:true,names:[]}))];
 }
 function regionStructureChanged(){return Object.values(b.regions).some(e=>{const o=originalRegions.get(e.id);return !o||o.members.length!==e.members.length||o.members.some((p,i)=>p!==e.members[i]);})||[...originalRegions.keys()].some(id=>!b.regions[String(id)]);}
 function transportChanges():TransportChange[]{return TRANSPORT_PATHS.flatMap(path=>{const original=originalTransport.get(path),modified=currentTransport.get(path);return original!==undefined&&modified!==undefined&&original!==modified?[{path,original,modified}]:[];});}
 function placementChanges():PlacementChange[]{return PLACEMENT_PATHS.flatMap(path=>{const original=originalPlacement.get(path),modified=currentPlacement.get(path);return original!==undefined&&modified!==undefined&&original!==modified?[{path,original,modified}]:[];});}
 function stateStructureChanged(){return Object.values(b.states).some(e=>{const o=originalStates.get(e.id);return !o||o.members.length!==e.members.length||o.members.some((p,i)=>p!==e.members[i]);})||[...originalStates.keys()].some(id=>!b.states[String(id)]);}
 function refreshEditButtons(){const count=sharedScriptEdits.length+contentEdits.length+gfxEdits.length+(advisorCategoryDraft?1:0)+unitTraitDrafts.length+countryTraitDrafts.length+characterDrafts.length+originalCharacterDrafts.length+ideologyFactionNames.length+ideologyAttributeEdits.length+ideologyIcons.length+ideologyModifierEdits.length+ideologyRuleEdits.length+ideologyTypeExtensions.length+ideologyLocEdits.length+ideologyColorEdits.length+ideologyDrafts.length*2+createdCountries.size*10+countryReferenceDrafts.length+countryPoliticsDrafts.length+countryFlagDrafts.length*3+countryCultureDrafts.length+countryNameEdits.length+(countryColorDraft?1:0)+countryChanges().length+placementChanges().length+changedStates().length+deletedStates().length+regionChanges().length+transportChanges().length+environmentEditCount()+changedDefinitions(originalDefinitions,currentDefinitions).length+(rasterDraft.size?1:0);undoBtn.hidden=redoBtn.hidden=exportBtn.hidden=!canEdit;undoBtn.disabled=!canEdit||!edits.canUndo;redoBtn.disabled=!canEdit||!edits.canRedo;exportBtn.disabled=!canEdit||!count;undoBtn.textContent=t('Undo');redoBtn.textContent=t('Redo');exportBtn.textContent=t('Export')+' ('+count+')';exportBtn.title=t('Export changed files as a separate mod');}
 let bordersDirty=false;
 function applyReplacements(entries:readonly EditReplacement<Entity|undefined>[],creation=false){
  if(!creation&&createdCountries.size&&entries.some(e=>reservedCountryState(e.id)||!e.before||!e.after))throw Error('Undo new country creation before changing its state or state identities');
  const prepared=prepareReplacements(entries,id=>b.states[String(id)],entry=>{
   const {id,before,after}=entry;
   if(!before&&!after||before&&before.id!==id||after&&after.id!==id||before&&after&&before.source!==after.source)throw Error('Invalid state lifecycle transaction');
   if(!after)requireHighestState(id,Object.values(b.states).map(s=>s.id));
   if(!before&&after&&(after.source!==(originalStates.get(id)?.source??'history/states/'+id+'-Editor.txt')||Object.values(b.states).some(s=>s.source.toLowerCase()===after.source.toLowerCase())))throw Error('State identity collision');
   return {entry,projection:after?stateData(after):undefined};
  });
  if(countryDrafts.size&&entries.some(e=>!e.before||!e.after))throw Error('Undo country capital changes before creating or deleting states');
  const membershipChanged=entries.some(({before,after})=>!before||!after||before.members.length!==after.members.length||before.members.some((p,i)=>p!==after.members[i]));
  if(membershipChanged&&placementChanges().length)throw Error('Undo placement edits before changing state membership');
  const moves=membershipChanged?topologyChanges(entries,id=>byId.get(id)):new Map<number,number>();
  for(const [pid,id] of moves)byId.get(pid)!.state=id;
  bordersDirty ||= moves.size>0;
  for(const {entry:{id,before,after},projection} of prepared){
   bordersDirty ||= before?.base_owner!==after?.base_owner||before?.impassable!==after?.impassable;
   if(after&&projection){b.states[String(id)]=after;data.set(id,projection);}else{delete b.states[String(id)];data.delete(id);territorySelection.delete(id);}
  }
  if(membershipChanged){
   const pairs:[number,number][]=[];
   for(const edge of b.boundaries){const a=byId.get(edge.a)?.state,z=byId.get(edge.b)?.state;if(a!=null&&z!=null&&a!==z)pairs.push([a,z]);}
   const colors=adjacentPalette(Object.values(b.states).map(s=>s.id),pairs);stateColors.clear();for(const [id,color] of colors)stateColors.set(id,color);
  }
  overlayDirty=true;
 }
 function refreshAfterTransaction(allWorkspaces=false){
  studioShell?.invalidate(allWorkspaces);
  if(bordersDirty){
   bordersDirty=false;
   lines.replaceChildren();tiles.clear();drawnBlocked.clear();neighbors.clear();lastBox='';lastMask=-1;borders();
   if(gpu)try{if(identityDirty){clearHover();gpu.dispose();gpu=null;if(useGpu)gpu=new GpuMap(canvas,b.provinces,gpuEdges());}else if(geometryDirty)gpu.replaceGeometry(b.provinces,gpuEdges());else gpu.replaceEdges(gpuEdges());}catch(err){gpu=null;renderer.querySelector<HTMLOptionElement>('option[value="gpu"]')!.disabled=true;fallback('WebGL geometry update failed: '+String(err));}
  }
  identityDirty=false;geometryDirty=false;refreshNames();refreshCount();refreshEditButtons();changeMode();
 }
 const stateDialog=el<HTMLDialogElement>('v-state-dialog'),stateForm=el<HTMLFormElement>('v-state-form'),stateFields=el('v-state-fields'),resourceFields=el('v-resource-fields'),resourceStatus=el('v-resource-status'),buildingFields=el('v-building-fields'),buildingStatus=el('v-building-status'),provinceFields=el('v-province-building-fields'),provinceStatus=el('v-province-building-status'),provinceTarget=el('v-province-target'),stateError=el('v-state-error'),stateApply=el<HTMLButtonElement>('v-state-apply');
 const nameFields=el('v-state-name-fields'),nameStatus=el('v-state-name-status');
 const politicsFields=el('v-politics-fields'),politicsStatus=el('v-politics-status');
 const vpFields=el('v-vp-fields'),vpNames=el('v-vp-names'),vpStatus=el('v-vp-status'),vpTarget=el('v-vp-target');
 const historyFields=el('v-history-fields'),historyStatus=el('v-history-status');
 type StateChanges={history:HistoryChange[];vp:string|null|undefined;vpNames:NameOverrides;politics:PoliticalChange[];names:NameOverrides;base:BaseChange[];properties:PropertyChange[];resources:ResourceChange[];buildings:BuildingChange[];province:Province;facilities:ProvinceBuildingChange[]};
 const editorPages=['base','resources','buildings','province','names','politics','vp','history'] as const;
 function stateEditorPage(page:typeof editorPages[number]){for(const key of editorPages){el('v-state-page-'+key).hidden=key!==page;el('v-state-tab-'+key).setAttribute('aria-pressed',String(key===page));}}
 for(const page of editorPages)el('v-state-tab-'+page).addEventListener('click',()=>stateEditorPage(page));
 installStudioValidation(stateDialog,t);let stateInvalid=false;stateDialog.addEventListener('invalid',ev=>{if(stateInvalid||!(ev.target instanceof HTMLElement))return;const page=editorPages.find(key=>el('v-state-page-'+key).contains(ev.target as Node));if(page){stateInvalid=true;stateEditorPage(page);queueMicrotask(()=>{stateInvalid=false;});}},true);
 let editingState:Entity|null=null;
 let collectStateChanges:(()=>StateChanges)|null=null;
 function applyState(e:Entity,changes:StateChanges){
  if(!canEdit||exporting||b.states[String(e.id)]!==e)throw Error('Editing unavailable or stale selection');
  if(e.lossy_utf8)throw Error('Original is not lossless UTF-8');
  const basicRaw=patchBaseStateBatch(e.raw,e.id,changes.base);
  const baseRaw=patchStateProperties(basicRaw,e.id,categoryDefinitions(),changes.properties);
  const resourceRaw=patchStateResources(baseRaw,e.id,resourceDefinitions(),changes.resources);
  const buildingRaw=patchStateBuildings(resourceRaw,e.id,buildingDefinitions(),changes.buildings);
  if(changes.facilities.length&&(changes.province.state!==e.id||byId.get(changes.province.id)!==changes.province))throw Error('Province selection is stale');
  const facilityRaw=patchProvinceBuildings(buildingRaw,e.id,changes.province,buildingDefinitions(),changes.facilities);
  const politicsRaw=patchStatePolitics(facilityRaw,e.id,effectiveCountryTags(),changes.politics);
  const vpChanged=changes.vp!==undefined||Object.keys(changes.vpNames).length>0;
  if(vpChanged&&(changes.province.kind!=='land'||changes.province.state!==e.id||byId.get(changes.province.id)!==changes.province||!e.members.includes(changes.province.id)))throw Error('Province selection is stale');
  const vpRaw=changes.vp===undefined?politicsRaw:patchVictoryPoint(politicsRaw,e.id,changes.province,changes.vp);
  const raw=patchStateHistory(vpRaw,e.id,changes.history);
  const vpNameOverrides={...e.vpNameOverrides};
  if(Object.keys(changes.vpNames).length){const id=changes.province.id,key=String(id);const next=updateNames(vpNameOverrides[key]??{},changes.vpNames,vpNameCatalogs,id);if(nameEntries(next).length)vpNameOverrides[key]=next;else delete vpNameOverrides[key];}
  if(Object.keys(changes.names).length&&(!stateNameKey(e.id,e.name)||Object.values(b.states).some(s=>s.id!==e.id&&s.name===e.name)))throw Error('State name key is not unique and canonical');
  const nameOverrides=updateNames(e.nameOverrides??{},changes.names,stateNameCatalogs,e.id);
  if(raw===e.raw&&JSON.stringify(nameEntries(nameOverrides))===JSON.stringify(nameEntries(e.nameOverrides))&&JSON.stringify(vpNameOverrides)===JSON.stringify(e.vpNameOverrides??{}))return;
  const parsed=directFields(raw,e.id),next={...e,...parsed,raw,nameOverrides,vpNameOverrides};
  next.manpower=parsed.fields.find(f=>f.key==='manpower')?.value??null;
  next.local_supplies=parsed.fields.find(f=>f.key==='local_supplies')?.value??null;
  if(changes.properties.some(c=>c.key==='state_category'))next.category=parsed.fields.find(f=>f.key==='state_category')?.value??null;
  if(changes.politics.some(c=>c.key==='owner'))next.base_owner=parsed.history.find(f=>f.key==='owner')?.value??null;
  if(changes.properties.some(c=>c.key==='impassable'))next.impassable=parsed.fields.find(f=>f.key==='impassable')?.value??null;
  if(edits.commit([{id:e.id,before:e,after:next}],applyReplacements))refreshAfterTransaction();
 }
 function openStateEditor(e:Entity,p:Province,page:typeof editorPages[number]='base'){
  if(!canEdit||exporting||stateDialog.open||b.states[String(e.id)]!==e)return;
  editingState=e;collectStateChanges=null;historyFields.replaceChildren();historyStatus.textContent='';vpFields.replaceChildren();vpNames.replaceChildren();vpStatus.textContent='';vpTarget.textContent=t('Province ID')+' '+p.id;politicsFields.replaceChildren();politicsStatus.textContent='';nameFields.replaceChildren();nameStatus.textContent='';stateFields.replaceChildren();resourceFields.replaceChildren();buildingFields.replaceChildren();provinceFields.replaceChildren();resourceStatus.textContent='';buildingStatus.textContent='';provinceStatus.textContent='';provinceTarget.textContent=t('Province ID')+' '+p.id+' · '+t('Coastal (raw)')+': '+t(p.coastal);stateError.textContent='';stateApply.disabled=true;stateEditorPage(page);
  el('v-state-dialog-entity').textContent=label(e)+' · '+t('State ID')+' '+e.id;
  el('v-state-dialog-source').textContent=e.source;
  try{
   if(e.lossy_utf8)throw Error('Lossy source cannot be edited');
   directFields(e.raw,e.id);
   const baseGetters:(()=>BaseChange|null)[]=[],resourceGetters:(()=>ResourceChange|null)[]=[],buildingGetters:(()=>BuildingChange|null)[]=[],provinceGetters:(()=>ProvinceBuildingChange|null)[]=[],propertyGetters:(()=>PropertyChange|null)[]=[],politicsGetters:(()=>PoliticalChange|null)[]=[];
   const nameInputs=new Map<GameLanguage,{input:HTMLInputElement;initial:string}>(),vpNameInputs=new Map<GameLanguage,{input:HTMLInputElement;initial:string}>();
   const vpGetters:(()=>{key:'victory_points';value:string|null}|null)[]=[];
   const historyDrafts=new Map<string,{initial:string|null;input:HTMLTextAreaElement;remove:HTMLInputElement}>();
   const collectHistory=():HistoryChange[]=>{const out:HistoryChange[]=[];for(const [date,draft] of historyDrafts){if(draft.remove.checked){if(draft.initial!==null)out.push({date,value:null});}else if(draft.initial===null||draft.input.value!==draft.initial)out.push({date,value:draft.input.value});}return out;};
   const collectVpNames=():NameOverrides=>{const out:NameOverrides={};for(const [lang,{input,initial}] of vpNameInputs)if(input.value.trim()!==initial)out[lang]=input.value.trim();return out;};
   const collectNames=():NameOverrides=>{const out:NameOverrides={};for(const [lang,{input,initial}] of nameInputs)if(input.value.trim()!==initial)out[lang]=input.value.trim();return out;};
   function refreshDraft(){stateError.textContent='';stateApply.disabled=!Object.keys(collectNames()).length&&!Object.keys(collectVpNames()).length&&!collectHistory().length&&![...vpGetters,...baseGetters,...resourceGetters,...buildingGetters,...provinceGetters,...propertyGetters,...politicsGetters].some(get=>get()!==null);}
   function numericField<K extends string>(container:HTMLElement,slot:{key:K;value:string|null;issue:string|null},titleText:string,integer:boolean,allowRemove:boolean,prefix:string,getters:(()=>{key:K;value:string|null}|null)[],hint?:string){
    const row=document.createElement('div');row.className='v-state-field';
    const title=document.createElement('label');title.textContent=titleText;title.htmlFor=prefix+slot.key;
    const input=document.createElement('input');input.id=title.htmlFor;input.type='text';input.inputMode=integer?'numeric':'decimal';input.maxLength=24;input.autocomplete='off';input.value=slot.value??'';input.placeholder=t('Not defined');input.disabled=!!slot.issue;
    const note=document.createElement('small');note.textContent=slot.issue??hint??t(integer?'Whole number, 0–2147483647':'Nonnegative decimal, max 2147483647');note.id=input.id+'-hint';input.setAttribute('aria-describedby',note.id);
    row.append(title,input,note);
    if(!slot.issue){
     let remove:HTMLInputElement|null=null;
     if(allowRemove&&slot.value!==null){
      const option=document.createElement('label');option.className='v-state-remove';remove=document.createElement('input');remove.type='checkbox';option.append(remove,document.createTextNode(t('Remove assignment')));row.append(option);
      const checkbox=remove;checkbox.addEventListener('change',()=>{input.disabled=checkbox.checked;refreshDraft();});
     }
     const original=slot.value;
     getters.push(()=>{if(remove?.checked)return {key:slot.key,value:null};const value=input.value.trim();return value===(original??'')?null:{key:slot.key,value};});
     input.addEventListener('input',refreshDraft);
    }
    container.append(row);
   }
   for(const slot of baseSlots(e.raw,e.id))numericField(stateFields,slot,t(slot.key==='manpower'?'Manpower':'Local supplies'),slot.key==='manpower',slot.key==='local_supplies','v-state-field-',baseGetters);
   const properties=propertySlots(e.raw,e.id);
   const category=properties.find(s=>s.key==='state_category')!,factorSlot=properties.find(s=>s.key==='buildings_max_level_factor')!;
   const options=stateCategories(categoryDefinitions());
   const categoryRow=document.createElement('div');categoryRow.className='v-state-field';
   const categoryLabel=document.createElement('label');categoryLabel.htmlFor='v-state-category';categoryLabel.textContent=t('Category');
   const categorySelect=document.createElement('select');categorySelect.id=categoryLabel.htmlFor;
   const categoryNote=document.createElement('small');categoryNote.id='v-state-category-hint';categorySelect.setAttribute('aria-describedby',categoryNote.id);
   const initial=category.value??'';
   if(!options.some(o=>o.key===initial)){const current=document.createElement('option');current.value=initial;current.textContent=initial||t('Not defined');categorySelect.append(current);}
   for(const def of options){const option=document.createElement('option');option.value=def.key;option.textContent=def.key;categorySelect.append(option);}
   categorySelect.value=initial;categorySelect.disabled=!!category.issue||!options.length;
   function updateCategoryNote(){const selected=options.find(o=>o.key===categorySelect.value);categoryNote.textContent=category.issue??(!options.length?t('State category definitions unavailable. Reopen after source loading completes.'):t('Declared base building slots')+': '+(selected?.slots??t('Unresolved / unsupported')));}
   updateCategoryNote();categorySelect.addEventListener('change',()=>{updateCategoryNote();refreshDraft();});
   categoryRow.append(categoryLabel,categorySelect,categoryNote);stateFields.append(categoryRow);
   if(!categorySelect.disabled)propertyGetters.push(()=>categorySelect.value===initial?null:{key:'state_category',value:categorySelect.value});
   numericField(stateFields,factorSlot,t('Building cap factor'),false,true,'v-state-property-',propertyGetters);
   const impassable=properties.find(s=>s.key==='impassable')!;
   const impassableRow=document.createElement('div');impassableRow.className='v-state-field';
   const impassableLabel=document.createElement('label');impassableLabel.htmlFor='v-state-impassable';impassableLabel.textContent=t('Impassable');
   const impassableSelect=document.createElement('select');impassableSelect.id=impassableLabel.htmlFor;
   for(const [value,label] of [['','Not defined'],['yes','Yes'],['no','No']]){const option=document.createElement('option');option.value=value;option.textContent=t(label);impassableSelect.append(option);}
   impassableSelect.value=impassable.value??'';impassableSelect.disabled=!!impassable.issue;
   const impassableNote=document.createElement('small');impassableNote.textContent=impassable.issue??t('Changes the native state flag, not province adjacency rules.');
   impassableRow.append(impassableLabel,impassableSelect,impassableNote);stateFields.append(impassableRow);
   if(!impassable.issue){impassableSelect.addEventListener('change',refreshDraft);propertyGetters.push(()=>impassableSelect.value===(impassable.value??'')?null:{key:'impassable',value:impassableSelect.value||null});}
   const defs=resourceDefinitions();
   if(!defs.length)resourceStatus.textContent=t('Resource definitions unavailable. Reopen after source loading completes.');
   else{
    resourceStatus.textContent=t('Blank means not defined; zero is an explicit value. Unknown and ambiguous resource definitions are not editable.');
    try{
     for(const slot of resourceSlots(e.raw,e.id,defs)){
      const translated=t(slot.key);
      numericField(resourceFields,slot,translated===slot.key?slot.key:translated+' ('+slot.key+')',false,true,'v-resource-field-',resourceGetters);
     }
    }catch(err){resourceStatus.textContent=String(err);}
   }
   const buildings=buildingDefinitions();
   if(!buildings.length)buildingStatus.textContent=t('Building definitions unavailable. Reopen after source loading completes.');
   else{
    buildingStatus.textContent=t('Declared per-building caps only. Shared slots, technology, conditions and effective game limits are not evaluated. Province facilities are separate.');
    try{for(const slot of stateBuildingSlots(e.raw,e.id,buildings)){
     const name=t(displayKey(slot.key));
     numericField(buildingFields,slot,name===slot.key?slot.key:name+' ('+slot.key+')',true,true,'v-building-field-',buildingGetters,t('Declared maximum')+': '+slot.max+(slot.shared?' · '+t('Shared construction slots'):''));
    }}catch(err){buildingStatus.textContent=String(err);}
   }
   if(p.kind!=='land'||p.state!==e.id)provinceStatus.textContent=t('Select a land province in this state.');
   else if(!buildings.length)provinceStatus.textContent=t('Building definitions unavailable. Reopen after source loading completes.');
   else{
    provinceStatus.textContent=t('Direct facility levels only. Coast and simple aggregate caps are checked. Transport, grouped caps, DLC facilities and model placement require separate editors.');
    try{const slots=provinceBuildingSlots(e.raw,e.id,p,buildings);
     if(!slots.length)provinceStatus.textContent=t('No supported editable fields');
     for(const slot of slots){
      const name=t(displayKey(slot.key)),hint=t('Declared maximum')+': '+slot.max+(slot.stateMax===null?'':' · '+t('Declared state total')+': '+slot.stateMax)+(slot.coastalOnly?' · '+t('Coastal province required'):'');
      numericField(provinceFields,slot,name===slot.key?slot.key:name+' ('+slot.key+')',true,true,'v-province-building-',provinceGetters,hint);
     }
    }catch(err){provinceStatus.textContent=String(err);}
   }
   if(!stateNameKey(e.id,e.name)||Object.values(b.states).some(s=>s.id!==e.id&&s.name===e.name))nameStatus.textContent=t('Only unique standard state name keys are editable.');
   else{
    nameStatus.textContent=t('Edit any available language. Clear an override to restore the original. Missing languages are not automatically translated.');
    for(const lang of GAME_LANGUAGES){
     const cat=stateNameCatalogs.get(lang),original=cat?.get(e.id),initial=e.nameOverrides?.[lang]??'';
     const row=document.createElement('div');row.className='v-state-field';const title=document.createElement('label');title.htmlFor='v-state-name-'+lang;title.textContent=LANGUAGE_NAMES[lang];
     const input=document.createElement('input');input.id=title.htmlFor;input.type='text';input.maxLength=160;input.value=initial;input.placeholder=original??t('Not defined');input.disabled=!cat||original===null;
     const hint=document.createElement('small');hint.textContent=!cat?t('Language source unavailable'):original===null?t('Unresolved / unsupported'):t('Original name')+': '+(original??t('Not defined'));
     row.append(title,input,hint);nameFields.append(row);
     if(!input.disabled){nameInputs.set(lang,{input,initial});input.addEventListener('input',refreshDraft);}
    }
   }
   if(!effectiveCountryTags().length)politicsStatus.textContent=t('Country tag definitions unavailable. Reopen after source loading completes.');
   else{
    politicsStatus.textContent=t('Undated directives only. Ownership, control, cores and claims are independent. Dated and conditional effects remain unchanged.');
    try{for(const slot of politicalSlots(e.raw,e.id)){
     const row=document.createElement('div');row.className='v-state-field';
     const title=document.createElement('label');title.textContent=t(({owner:'Owner',controller:'Controller',add_core_of:'Cores',add_claim_by:'Claims'} as const)[slot.key]);title.htmlFor='v-politics-'+slot.key;
     const select=document.createElement('select');select.id=title.htmlFor;
     const tagLabel=(tag:string)=>tag+(countryLabels.has(tag)?' · '+countryLabels.get(tag):'');
     const initial=slot.values.slice(),chosen=initial.slice();
     const isSingle=slot.key==='owner'||slot.key==='controller';
     function option(value:string,label:string){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
     option('',t(isSingle?'Not defined':'Select country'));
     for(const tag of [...new Set([...effectiveCountryTags(),...initial])].sort())option(tag,tagLabel(tag));
     select.disabled=!!slot.issue;
     row.append(title,select);
     if(slot.issue){const msg=document.createElement('small');msg.textContent=slot.issue;row.append(msg);}
     else if(isSingle){
      select.value=initial[0]??'';
      if(slot.key==='owner'&&initial.length)select.options[0].disabled=true;
      select.addEventListener('change',refreshDraft);
      politicsGetters.push(()=>select.value===(initial[0]??'')?null:{key:slot.key,values:select.value?[select.value]:[]});
     }else{
      const add=document.createElement('button');add.type='button';add.textContent=t('Add country');
      const list=document.createElement('div');list.className='v-politics-list';
      function renderList(){
       list.replaceChildren();
       for(const tag of chosen){
        const item=document.createElement('div');item.className='v-politics-item';
        const name=document.createElement('span');name.textContent=tagLabel(tag);
        const remove=document.createElement('button');remove.type='button';remove.textContent=t('Remove');remove.addEventListener('click',()=>{chosen.splice(chosen.indexOf(tag),1);renderList();refreshDraft();});item.append(name,remove);list.append(item);
       }
       add.disabled=!effectiveCountryTags().includes(select.value)||chosen.includes(select.value);
      }
      select.addEventListener('change',renderList);
      add.addEventListener('click',()=>{if(!effectiveCountryTags().includes(select.value)||chosen.includes(select.value))return;chosen.push(select.value);select.value='';renderList();refreshDraft();});
      row.append(add,list);renderList();
      politicsGetters.push(()=>chosen.length===initial.length&&chosen.every(tag=>initial.includes(tag))?null:{key:slot.key,values:chosen.slice()});
     }
     politicsFields.append(row);
    }}catch(err){politicsStatus.textContent=String(err);}
   }
   if(p.kind!=='land'||p.state!==e.id||!e.members.includes(p.id))vpStatus.textContent=t('Select a land province in this state.');
   else{
    vpStatus.textContent=t('Direct undated victory points only. Removing a score does not remove its localisation.');
    const slot=victoryPointSlot(e.raw,e.id,p);
    numericField(vpFields,slot,t('Victory points'),true,true,'v-vp-',vpGetters);
    if(!slot.issue)for(const lang of GAME_LANGUAGES){
     const cat=vpNameCatalogs.get(lang),original=cat?.get(p.id),initial=e.vpNameOverrides?.[String(p.id)]?.[lang]??'';
     const row=document.createElement('div');row.className='v-state-field';const title=document.createElement('label');title.htmlFor='v-vp-name-'+lang;title.textContent=LANGUAGE_NAMES[lang];
     const input=document.createElement('input');input.id=title.htmlFor;input.type='text';input.maxLength=160;input.value=initial;input.placeholder=original??t('Not defined');input.disabled=!cat||original===null;
     const hint=document.createElement('small');hint.textContent=!cat?t('Language source unavailable'):original===null?t('Unresolved / unsupported'):t('Original name')+': '+(original??t('Not defined'));
     row.append(title,input,hint);vpNames.append(row);if(!input.disabled){vpNameInputs.set(lang,{input,initial});input.addEventListener('input',refreshDraft);}
    }
   }
   try{
    historyStatus.textContent=t('Dated blocks use native script. Syntax is checked, not gameplay semantics. The map continues to show undated data.');
    const existing=historySlots(e.raw,e.id),reserved=new Set(existing.map(s=>s.date));
    const addRow=document.createElement('div');addRow.className='v-history-add';
    const dateLabel=document.createElement('label');dateLabel.htmlFor='v-history-new-date';dateLabel.textContent=t('New history date');
    const dateInput=document.createElement('input');dateInput.id=dateLabel.htmlFor;dateInput.type='text';dateInput.placeholder='1939.1.1';dateInput.maxLength=10;
    const add=document.createElement('button');add.type='button';add.textContent=t('Add date');addRow.append(dateLabel,dateInput,add);historyFields.append(addRow);
    const list=document.createElement('div');list.className='v-history-list';historyFields.append(list);
    function renderDate(date:string,value:string,issue:string|null,isNew=false){
     const row=document.createElement('section');row.className='v-history-entry';row.dataset.date=date;
     const head=document.createElement('div');head.className='v-history-head';const title=document.createElement('strong');title.textContent=date;head.append(title);
     const input=document.createElement('textarea');input.rows=6;input.spellcheck=false;input.setAttribute('aria-label',t('History script')+' '+date);input.value=value;input.disabled=!!issue;
     row.append(head,input);
     if(issue){const note=document.createElement('small');note.textContent=issue;row.append(note);}
     else{
      const removeLabel=document.createElement('label');removeLabel.className='v-state-remove';const remove=document.createElement('input');remove.type='checkbox';removeLabel.append(remove,document.createTextNode(t('Delete date block')));head.append(removeLabel);
      historyDrafts.set(date,{initial:isNew?null:input.value,input,remove});
      remove.addEventListener('change',()=>{input.disabled=remove.checked;refreshDraft();});input.addEventListener('input',refreshDraft);
     }
     const order=(d:string)=>{const [y,m,day]=d.split('.').map(Number);return y*10000+m*100+day;};
     const later=Array.from(list.children).find(c=>order((c as HTMLElement).dataset.date??'')>order(date));list.insertBefore(row,later??null);
    }
    for(const slot of existing)renderDate(slot.date,slot.value,slot.issue);
    add.addEventListener('click',()=>{const date=historyDate(dateInput.value.trim());if(!date||reserved.has(date)){stateError.textContent=t('Invalid or existing history date');return;}reserved.add(date);renderDate(date,'{\n\t\n}',null,true);dateInput.value='';refreshDraft();});
   }catch(err){historyStatus.textContent=String(err);}
   collectStateChanges=()=>({history:collectHistory(),vp:vpGetters[0]?.()?.value, vpNames:collectVpNames(),politics:politicsGetters.map(get=>get()).filter((change):change is PoliticalChange=>change!==null),names:collectNames(),base:baseGetters.map(get=>get()).filter((change):change is BaseChange=>change!==null),properties:propertyGetters.map(get=>get()).filter((change):change is PropertyChange=>change!==null),resources:resourceGetters.map(get=>get()).filter((change):change is ResourceChange=>change!==null),buildings:buildingGetters.map(get=>get()).filter((change):change is BuildingChange=>change!==null),province:p,facilities:provinceGetters.map(get=>get()).filter((change):change is ProvinceBuildingChange=>change!==null)});
   refreshDraft();
   if(!baseGetters.length&&!resourceGetters.length&&!buildingGetters.length&&!provinceGetters.length&&!propertyGetters.length&&!nameInputs.size&&!politicsGetters.length&&!vpGetters.length&&!vpNameInputs.size&&!historyDrafts.size&&!historyFields.children.length)stateError.textContent=t('No supported editable fields');
  }catch(err){stateError.textContent=String(err);}
  stateDialog.showModal();
 }
 stateForm.addEventListener('submit',ev=>{
  ev.preventDefault();
  if(!editingState||!collectStateChanges||stateApply.disabled)return;
  try{applyState(editingState,collectStateChanges());stateDialog.close();el<HTMLButtonElement>('v-edit-selected-state')?.focus();}
  catch(err){stateError.textContent=String(err);}
 });
 for(const id of ['v-state-x','v-state-cancel'])el<HTMLButtonElement>(id).addEventListener('click',()=>stateDialog.close());
 stateDialog.addEventListener('close',()=>{editingState=null;collectStateChanges=null;historyFields.replaceChildren();historyStatus.textContent='';vpFields.replaceChildren();vpNames.replaceChildren();vpStatus.textContent='';vpTarget.textContent='';politicsFields.replaceChildren();politicsStatus.textContent='';nameFields.replaceChildren();nameStatus.textContent='';stateFields.replaceChildren();resourceFields.replaceChildren();buildingFields.replaceChildren();provinceFields.replaceChildren();resourceStatus.textContent='';buildingStatus.textContent='';provinceStatus.textContent='';provinceTarget.textContent='';stateError.textContent='';stateApply.disabled=true;});
 function openTransfer(e:Entity,p:Province){
  if(!canEdit||exporting||p.kind!=='land'||p.state!==e.id||b.states[String(e.id)]!==e)return;
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const heading=document.createElement('h2');heading.textContent=t('Transfer province');
  const info=document.createElement('p');info.textContent=t('Province ID')+' '+p.id+' · '+label(e)+' ('+e.id+')';
  const targetLabel=document.createElement('label');targetLabel.textContent=t('Destination state');targetLabel.htmlFor='v-transfer-target';
  const select=document.createElement('select');select.id=targetLabel.htmlFor;
  const empty=document.createElement('option');empty.value='';empty.textContent=t('Select state');select.append(empty);
  const nearby=new Set([...(neighbors.get(p.id)??[])].map(id=>byId.get(id)?.state).filter(id=>id!==null&&id!==undefined&&id!==e.id));
  const validTarget=(s:Entity)=>s.id!==e.id&&!s.lossy_utf8&&s.members.every(pid=>byId.get(pid)?.region===p.region);
  for(const state of Object.values(b.states).filter(validTarget).sort((a,b)=>Number(nearby.has(b.id))-Number(nearby.has(a.id))||a.id-b.id)){
   const option=document.createElement('option');option.value=String(state.id);option.textContent=state.id+' · '+label(state)+(nearby.has(state.id)?' · '+t('Adjacent'):'');select.append(option);
  }
  const warning=document.createElement('p');warning.className='v-state-note';warning.textContent=t('Moves direct victory points and province facilities. State totals stay unchanged. Review model placements, connectivity and external references manually.');
  const error=document.createElement('p');error.setAttribute('role','alert');error.className='v-transfer-error';
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Transfer province');apply.disabled=true;
  select.addEventListener('change',()=>{apply.disabled=!select.value;error.textContent='';});
  actions.append(cancel,apply);form.append(heading,info,targetLabel,select,warning,error,actions);referenceSearch(select,t);dialog.append(form);document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{
   ev.preventDefault();
   try{
    const target=b.states[select.value];if(!target||!validTarget(target)||exporting||e.lossy_utf8||p.state!==e.id||b.states[String(e.id)]!==e)throw Error('Stale or unsupported transfer');
    const moved=transferProvince(e,target,p.id),sourceNames={...e.vpNameOverrides},targetNames={...target.vpNameOverrides},key=String(p.id);
    if(sourceNames[key]){if(targetNames[key])throw Error('Duplicate province name draft');targetNames[key]=sourceNames[key];delete sourceNames[key];}
    const a={...e,...moved.source,...directFields(moved.source.raw,e.id),vpNameOverrides:sourceNames};
    const z={...target,...moved.target,...directFields(moved.target.raw,target.id),vpNameOverrides:targetNames};
    if(edits.commit([{id:e.id,before:e,after:a},{id:target.id,before:target,after:z}],applyReplacements)){dialog.close();refreshAfterTransaction();}
   }catch(err){showStudioError(error,err);}
  });
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function openCreateState(e:Entity,p:Province){
  if(!canEdit||exporting||e.lossy_utf8||e.members.length<=1||p.kind!=='land'||p.state!==e.id||b.states[String(e.id)]!==e)return;
  const categories=stateCategories(categoryDefinitions()),names=stateNameCatalogs.get('english');
  if(!politicalTags.length||!categories.length||!names){status.textContent=t('State creation requires loaded country, category and English name definitions.');return;}
  if(deletedStates().length){status.textContent=t('Undo original state deletion before creating another state.');return;}
  const id=Math.max(0,...Object.values(b.states).map(s=>s.id),...originalStates.keys())+1;
  if([...stateNameCatalogs.values()].some(c=>c.has(id))){status.textContent=t('Next consecutive state ID has an existing localisation key.');return;}
  if(id>2147483647){status.textContent='No available state ID';return;}
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const heading=document.createElement('h2');heading.textContent=t('Create state');
  const info=document.createElement('p');info.textContent=t('State ID')+' '+id+' · '+t('Province ID')+' '+p.id+' · '+label(e);
  form.append(heading,info);
  const picks=document.createElement('fieldset');picks.className='v-split-picks';
  const legend=document.createElement('legend');legend.textContent=t('Provinces to split');picks.append(legend);
  const selectedProvinces=new Map<number,HTMLInputElement>();
  for(const pid of e.members){const q=byId.get(pid);if(!q||q.kind!=='land'||q.state!==e.id)continue;const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=pid===p.id;l.append(c,document.createTextNode(String(pid)+(localized.get('VICTORY_POINTS_'+pid)?' · '+localized.get('VICTORY_POINTS_'+pid):'')));picks.append(l);selectedProvinces.set(pid,c);}
  form.append(picks);
  function field(labelText:string,control:HTMLInputElement|HTMLSelectElement){
   const label=document.createElement('label');label.textContent=t(labelText);label.append(control);form.append(label);
  }
  const name=document.createElement('input');name.required=true;name.maxLength=160;name.value='New state '+id;field('English name',name);
  const owner=document.createElement('select');for(const tag of politicalTags){const option=document.createElement('option');option.value=tag;option.textContent=tag+' · '+(countryLabels.get(tag)??tag);owner.append(option);}
  if(e.base_owner&&politicalTags.includes(e.base_owner))owner.value=e.base_owner;else{owner.selectedIndex=-1;owner.required=true;}field('Owner',owner);
  const category=document.createElement('select');for(const def of categories){const option=document.createElement('option');option.value=def.key;option.textContent=def.key;category.append(option);}
  if(e.category&&categories.some(c=>c.key===e.category))category.value=e.category;else{category.selectedIndex=-1;category.required=true;}field('Category',category);
  const manpower=document.createElement('input');manpower.required=true;manpower.inputMode='numeric';manpower.value='0';manpower.maxLength=10;field('Manpower',manpower);
  const warning=document.createElement('p');warning.className='v-state-note';warning.textContent=t('Creates a new state from the selected provinces. Direct facilities and victory points move; other state totals, cores, history and external references are not copied. Review placements and connectivity manually.');
  const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Create state');actions.append(cancel,apply);
  form.append(warning,error,actions);memberFilter(picks,selectedProvinces,t);referenceSearch(owner,t);referenceSearch(category,t);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{
   ev.preventDefault();try{
    if(exporting||b.states[String(e.id)]!==e||p.state!==e.id||b.states[String(id)]||originalStates.has(id)||[...stateNameCatalogs.values()].some(c=>c.has(id)))throw Error('Stale state creation or name key collision');
    if(!validStateName(name.value.trim())||!politicalTags.includes(owner.value)||!categories.some(c=>c.key===category.value))throw Error('Invalid new state properties');
    const ids=[...selectedProvinces].filter(([,c])=>c.checked).map(([pid])=>pid);
    if(new Set(ids.map(pid=>byId.get(pid)?.region)).size!==1)throw Error('New state must belong to one strategic region');
    const moved=splitState(e,ids,{id,owner:owner.value,category:category.value,manpower:manpower.value.trim()});
    const sourceNames={...e.vpNameOverrides},targetNames:Record<string,NameOverrides>={};
    for(const pid of ids){const key=String(pid);if(sourceNames[key]){targetNames[key]=sourceNames[key];delete sourceNames[key];}}
    const a:Entity={...e,...moved.source,...directFields(moved.source.raw,e.id),vpNameOverrides:sourceNames};
    const z:Entity={name:'STATE_'+id,...moved.target,...directFields(moved.target.raw,id),source:'history/states/'+id+'-Editor.txt',lossy_utf8:false,base_owner:owner.value,category:category.value,manpower:manpower.value.trim(),impassable:null,local_supplies:null,nameOverrides:{english:name.value.trim()},vpNameOverrides:targetNames};
    if(edits.commit([{id:e.id,before:e,after:a},{id,before:undefined,after:z}],applyReplacements)){dialog.close();refreshAfterTransaction();}
   }catch(err){showStudioError(error,err);}
  });
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function openMerge(e:Entity){
  if(!canEdit||exporting||e.lossy_utf8||b.states[String(e.id)]!==e)return;
  try{requireHighestState(e.id,Object.values(b.states).map(s=>s.id));if(!capitalLoaded||capitals.some(c=>c.state===e.id))throw Error('Capital references must be loaded and the source must not be a declared capital');}catch(err){status.textContent=String(err);return;}
  const regions=new Set(e.members.map(pid=>byId.get(pid)?.region));
  const eligible=(s:Entity)=>s.id!==e.id&&!s.lossy_utf8&&regions.size===1&&s.members.every(pid=>regions.has(byId.get(pid)?.region)&&byId.get(pid)?.kind==='land');
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const heading=document.createElement('h2');heading.textContent=t('Merge and remove state');
  const info=document.createElement('p');info.textContent=label(e)+' · '+e.id+' · '+e.members.length+' '+t('Provinces');
  const target=document.createElement('select');target.setAttribute('aria-label',t('Destination state'));const empty=document.createElement('option');empty.value='';empty.textContent=t('Select state');target.append(empty);
  for(const s of Object.values(b.states).filter(eligible).sort((a,b)=>a.id-b.id)){const o=document.createElement('option');o.value=String(s.id);o.textContent=s.id+' · '+label(s);target.append(o);}
  const warning=document.createElement('p');warning.className='v-state-note';warning.textContent=t('All provinces and direct facilities/VPs move. Source state-wide data and name overrides are discarded; destination totals, owner and history remain. External references and model placement require manual review. Original-state deletion exports a complete replacement state folder.');
  const accept=document.createElement('input');accept.type='checkbox';const ack=document.createElement('label');ack.className='v-state-remove';ack.append(accept,document.createTextNode(t('I accept discarding source state-wide data')));
  const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Merge and remove state');apply.disabled=true;
  const refresh=()=>{apply.disabled=!accept.checked||!target.value;};target.addEventListener('change',refresh);accept.addEventListener('change',refresh);actions.append(cancel,apply);
  form.append(heading,info,target,warning,ack,error,actions);referenceSearch(target,t);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   const z=b.states[target.value];if(exporting||!accept.checked||!z||!eligible(z)||b.states[String(e.id)]!==e||capitals.some(c=>c.state===e.id))throw Error('Stale or unsupported merge');
   requireHighestState(e.id,Object.values(b.states).map(s=>s.id));
   const moved=mergeStates(e,z),names={...z.vpNameOverrides};
   for(const [id,value] of Object.entries(e.vpNameOverrides??{})){if(names[id])throw Error('Duplicate province name draft');names[id]=value;}
   const after:Entity={...z,...moved,...directFields(moved.raw,z.id),vpNameOverrides:names};
   if(edits.commit([{id:e.id,before:e,after:undefined},{id:z.id,before:z,after}],applyReplacements)){dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function applyDefinitionReplacements(entries:readonly EditReplacement<ProvinceProperties>[]){
  const ready=prepareReplacements(entries,id=>currentDefinitions.get(id),entry=>{
   const p=byId.get(entry.id);if(!p)throw Error('Unknown province');
   if(p.kind!=='land')throw Error('Select a land province');
   if(entry.after!==originalDefinitions.get(entry.id))validateProvinceProperties(p,entry.after,definitionCatalog);
   return {p,entry};
  });
  for(const {p,entry} of ready){p.terrain=entry.after.terrain;p.continent=entry.after.continent;currentDefinitions.set(p.id,entry.after);}
 }
 function openProvinceDefinition(p:Province){
  if(!canEdit||exporting||p.kind!=='land')return;
  const before=currentDefinitions.get(p.id);if(!before)return;
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const title=document.createElement('h2');title.textContent=t('Edit province definition');
  const info=document.createElement('p');info.textContent=t('Province ID')+' '+p.id+' · '+p.rgb;
  form.append(title,info);
  function picker(labelText:string,values:string[],initial:string,display:(value:string)=>string){
   const label=document.createElement('label');label.textContent=t(labelText);
   const select=document.createElement('select');
   for(const value of [...new Set([initial,...values])]){const option=document.createElement('option');option.value=value;option.textContent=display(value);select.append(option);}
   select.value=initial;label.append(select);form.append(label);return select;
  }
  const terrain=picker('Terrain',definitionCatalog.terrains,before.terrain,value=>value);
  const continent=picker('Continent ID',definitionCatalog.continents,before.continent,value=>value+(continentLabels.has(value)?' · '+continentLabels.get(value):''));
  const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Changes land terrain and continent only. RGB, type, coast and map pixels stay unchanged. The terrain raster is not edited.');
  const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
  const refresh=()=>{apply.disabled=terrain.value===before.terrain&&continent.value===before.continent;};terrain.addEventListener('change',refresh);continent.addEventListener('change',refresh);refresh();
  actions.append(cancel,apply);form.append(note,error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   if(exporting||currentDefinitions.get(p.id)!==before)throw Error('Stale province definition');
   const after=validateProvinceProperties(p,{terrain:terrain.value,continent:continent.value},definitionCatalog);
   if(edits.commit([{id:p.id,before,after}],applyDefinitionReplacements)){dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function invalidateGeometryAnalysis(){
  riverReady=false;elevationReady=false;riverAudit=null;heightByProvince.clear();verifiedPixels=0;
  riverGroups.length=0;riverSvg.replaceChildren();riverBox='';riverToggle.checked=false;riverToggle.disabled=true;heightOption.disabled=true;
  if(modeEl.value==='elevation')modeEl.value='terrain';
  envButton.disabled=false;envErrors.length=0;envMessage();sourceSummary();
 }
 function applyNewProvince(entries:readonly EditReplacement<NewProvinceSession|undefined>[]){
  if(createdCountries.size)throw Error('Undo new country creation before changing province identities');
  const ready=prepareReplacements(entries,()=>newProvince,e=>e);
  if(ready.length!==1||envBusy)throw Error('Invalid province lifecycle transaction');
  const {before,after}=ready[0],{forward,entry:s}=splitTransition(newProvince,before,after);
  const id=s.plan.id,old=s.source;
  const expectedState=forward?s.beforeState:s.afterState,expectedRegion=forward?s.beforeRegion:s.afterRegion;
  const nextState=forward?s.afterState:s.beforeState,nextRegion=forward?s.afterRegion:s.beforeRegion;
  if(b.states[String(expectedState.id)]!==expectedState||b.regions[String(expectedRegion.id)]!==expectedRegion||byId.get(old.id)!==old||byId.has(id)!==!forward)throw Error('Stale province creation transaction');
  const projection=stateData(nextState),newGeometry=s.geometry.geometry.get(id)!;
  const shapes=[...new Set([...s.geometry.geometry.keys(),...(after?.geometry.geometry.keys()??[])])].filter(key=>key!==id||forward).map(key=>{
   const shape=after?.geometry.geometry.get(key)??originalGeometry.get(key),province=key===id?s.province:byId.get(key);
   if(!shape||!province)throw Error('Missing lifecycle geometry');return {province,shape,box:bounds(shape.path)};
  });
  const newBox=bounds(newGeometry.path);
  if(forward){
   b.provinces.push(s.province);byId.set(id,s.province);provinceBounds.set(id,newBox);
   const def={terrain:s.plan.terrain,continent:s.plan.continent};originalDefinitions.set(id,def);currentDefinitions.set(id,def);
  }else{
   b.provinces=b.provinces.filter(p=>p.id!==id);byId.delete(id);provinceBounds.delete(id);originalDefinitions.delete(id);currentDefinitions.delete(id);
   if(selected===id)selected=old.id;
  }
  for(const {province,shape,box} of shapes){province.path=shape.path;province.area=shape.area;provinceBounds.set(province.id,box);}
  b.states[String(nextState.id)]=nextState;data.set(nextState.id,projection);
  b.regions[String(nextRegion.id)]=nextRegion;weatherCache.delete(nextRegion.id);
  b.boundaries=after?after.geometry.boundaries:originalInterfaces.slice();
  rasterDraft=after?.draft??new Map();newProvince=after;
  changedGeometryIds=new Set(after?.geometry.geometry.keys()??[]);
  anchors.clear();overlayDirty=true;bordersDirty=true;geometryDirty=true;identityDirty=true;fillMode=null;
  invalidateGeometryAnalysis();
 }
 function applyMergedProvince(entries:readonly EditReplacement<MergeSession|undefined>[]){
  if(createdCountries.size)throw Error('Undo new country creation before changing province identities');
  const ready=prepareReplacements(entries,()=>mergedProvince,e=>e);
  if(ready.length!==1||envBusy)throw Error('Invalid merge transaction');
  const {before,after}=ready[0],m=after??before;if(!m||before&&after)throw Error('Invalid merge lifecycle');
  const {source,target,plan}=m,expectedState=after?m.beforeState:m.afterState,expectedRegion=after?m.beforeRegion:m.afterRegion;
  const nextState=after?m.afterState:m.beforeState,nextRegion=after?m.afterRegion:m.beforeRegion;
  if(b.states[String(expectedState.id)]!==expectedState||b.regions[String(expectedRegion.id)]!==expectedRegion||byId.get(target.id)!==target||(after?byId.get(source.id)!==source:byId.has(source.id)))throw Error('Stale merge lifecycle');
  const projection=stateData(nextState),shape=after?m.geometry.geometry.get(target.id):originalGeometry.get(target.id);
  if(!shape)throw Error('Missing merge geometry');
  const targetBox=bounds(shape.path),sourceBox=bounds(source.path);
  if(after){
   b.provinces=b.provinces.filter(p=>p.id!==source.id);byId.delete(source.id);provinceBounds.delete(source.id);currentDefinitions.delete(source.id);
   if(selected===source.id)selected=target.id;
  }else{
   b.provinces.splice(m.index,0,source);byId.set(source.id,source);provinceBounds.set(source.id,sourceBox);currentDefinitions.set(source.id,m.definition);
  }
  target.path=shape.path;target.area=shape.area;provinceBounds.set(target.id,targetBox);
  b.states[String(nextState.id)]=nextState;data.set(nextState.id,projection);b.regions[String(nextRegion.id)]=nextRegion;weatherCache.delete(nextRegion.id);
  b.boundaries=after?m.geometry.boundaries:originalInterfaces.slice();rasterDraft=after?m.draft:new Map();mergedProvince=after;
  changedGeometryIds=after?new Set([plan.target]):new Set();
  anchors.clear();overlayDirty=true;bordersDirty=true;geometryDirty=true;identityDirty=true;fillMode=null;invalidateGeometryAnalysis();
 }
 function applyEnvironment(entries:readonly EditReplacement<EnvironmentDraft>[]){
  if(envBusy)throw Error('Environment analysis is busy');
  const ready=prepareReplacements(entries,id=>environmentDrafts.get(ENV_LAYERS[id-1]),e=>{
   const layer=ENV_LAYERS[e.id-1],base=environmentBases.get(layer);if(!base)throw Error('Environment source unavailable');validateEnvironmentDraft(base,layer,e.after);return {layer,draft:e.after};
  });
  for(const e of ready)environmentDrafts.set(e.layer,e.draft);
  if(ready.some(e=>e.layer==='heightmap'||e.layer==='rivers'))invalidateGeometryAnalysis();
 }
 async function openEnvironmentEditor(layer:EnvironmentLayer,p:Province){
  if(!canEdit||exporting||rasterBusy||envBusy)return;rasterBusy=true;
  try{
   const base=await getEnvironmentBase(layer),map=base.map,before=environmentDrafts.get(layer)!;if(exporting){rasterBusy=false;return;}
   const size=128,box=provinceBounds.get(p.id)!;
   let ox=Math.max(0,Math.min(Math.max(0,map.width-size),Math.floor((box[0]+box[2])*map.width/(2*b.width)-size/2))),oy=Math.max(0,Math.min(Math.max(0,map.height-size),Math.floor((box[1]+box[3])*map.height/(2*b.height)-size/2)));
   let draft=new Map(before),start:PixelPoint|null=null,last:PixelPoint|null=null,active:number|null=null;
   const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
   const form=document.createElement('form');form.className='v-transfer-form';
   const title=document.createElement('h2');title.textContent=t('Edit environment layer')+' · '+layer+'.bmp';
   const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Edit original palette indices. Terrain and trees are shown in this preview only. Reload environment analysis after height or river changes; game validation is required.');
   const info=document.createElement('p'),error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
   const preview=document.createElement('canvas');preview.width=size;preview.height=size;preview.className='v-raster-canvas';preview.setAttribute('aria-label',t('Environment pixel preview'));
   const ctx=preview.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   const controls=document.createElement('div');controls.className='v-raster-controls';
   const tool=document.createElement('select');for(const [value,name] of [['brush','Brush'],...(layer==='rivers'?[]:[['rectangle','Rectangle']]),['restore','Restore original pixels'],['sample','Sample palette index']]){const o=document.createElement('option');o.value=value;o.textContent=t(name);tool.append(o);}
   const palette=document.createElement('select');for(const i of [...base.allowed].sort((a,b)=>a-b)){const o=document.createElement('option');o.value=String(i);o.textContent=i+' · '+map.palette[i];palette.append(o);}palette.setAttribute('aria-label',t('Palette index'));
   const swatch=document.createElement('span');swatch.style.cssText='display:inline-block;width:28px;height:28px;border:1px solid #fff';
   const radius=document.createElement('input');radius.type='range';radius.min='1';radius.max='16';radius.value=layer==='rivers'?'1':'3';radius.disabled=layer==='rivers';radius.setAttribute('aria-label',t('Brush radius'));
   controls.append(tool,palette,swatch,radius);
   const position=document.createElement('div');position.className='v-raster-controls';
   const xInput=document.createElement('input'),yInput=document.createElement('input');for(const [input,max,label] of [[xInput,map.width-1,'X'],[yInput,map.height-1,'Y']] as const){input.type='number';input.min='0';input.max=String(max);input.step='1';input.setAttribute('aria-label',label);input.style.width='100px';position.append(input);}
   const go=document.createElement('button');go.type='button';go.textContent=t('Go to pixel');position.append(go);
   const actions=document.createElement('div');actions.className='v-state-dialog-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
   const reset=document.createElement('button');reset.type='button';reset.textContent=t('Reset draft');reset.addEventListener('click',()=>{draft=new Map(before);start=last=null;render();});
   const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
   const colors=map.palette.map(c=>parseInt(c.slice(1),16));
   function render(){
    const image=ctx!.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const wx=ox+x,wy=oy+y,j=(y*size+x)*4;if(wx>=map.width||wy>=map.height)continue;
     const i=wy*map.width+wx,val=environmentPixel(base,draft,i),rgb=colors[val];
     image.data[j]=rgb>>>16;image.data[j+1]=(rgb>>>8)&255;image.data[j+2]=rgb&255;image.data[j+3]=255;
     if(tool.value==='rectangle'&&start&&last&&wx>=Math.min(start.x,last.x)&&wx<=Math.max(start.x,last.x)&&wy>=Math.min(start.y,last.y)&&wy<=Math.max(start.y,last.y)){image.data[j]=(image.data[j]+255)/2;image.data[j+1]=(image.data[j+1]+210)/2;image.data[j+2]/=2;}
    }
    ctx!.putImageData(image,0,0);swatch.style.backgroundColor=map.palette[Number(palette.value)];
    info.textContent=map.width+' × '+map.height+' · '+ox+', '+oy+' · '+t('Changed pixels')+': '+draft.size;
    apply.disabled=sameEnvironmentDraft(draft,before);xInput.value=String(ox);yInput.value=String(oy);
   }
   function move(x:number,y:number){if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;ox=Math.max(0,Math.min(Math.max(0,map.width-size),x));oy=Math.max(0,Math.min(Math.max(0,map.height-size),y));render();}
   go.addEventListener('click',()=>move(Number(xInput.value),Number(yInput.value)));
   for(const [label,dx,dy] of [['←',-64,0],['↑',0,-64],['↓',0,64],['→',64,0]] as const){const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>move(ox+dx,oy+dy));position.append(button);}
   palette.addEventListener('change',render);tool.addEventListener('change',()=>{start=last=null;render();});
   function point(ev:PointerEvent):PixelPoint{const r=preview.getBoundingClientRect();return {x:Math.min(map.width-1,ox+Math.max(0,Math.min(size-1,Math.floor((ev.clientX-r.left)*size/r.width)))),y:Math.min(map.height-1,oy+Math.max(0,Math.min(size-1,Math.floor((ev.clientY-r.top)*size/r.height))))};}
   function stroke(a:PixelPoint,z:PixelPoint){draft=paintEnvironmentStroke(base,layer,draft,a,z,{value:tool.value==='restore'?null:Number(palette.value),radius:Number(radius.value)});}
   preview.addEventListener('pointerdown',ev=>{if(ev.button!==0||active!==null)return;const p=point(ev);
    try{error.textContent='';if(tool.value==='sample'){const val=environmentPixel(base,draft,p.y*map.width+p.x);if(base.allowed.has(val))palette.value=String(val);else error.textContent=t('Protected palette index');render();return;}
     preview.setPointerCapture(ev.pointerId);active=ev.pointerId;start=last=p;if(tool.value!=='rectangle')stroke(p,p);render();
    }catch(err){showStudioError(error,err);active=null;start=last=null;}
   });
   preview.addEventListener('pointermove',ev=>{if(active!==ev.pointerId||!last)return;const p=point(ev);try{if(tool.value!=='rectangle')stroke(last,p);last=p;error.textContent='';render();}catch(err){showStudioError(error,err);}});
   preview.addEventListener('pointerup',ev=>{if(active!==ev.pointerId)return;try{if(start&&tool.value==='rectangle')draft=paintEnvironmentRect(base,layer,draft,start,point(ev),Number(palette.value));else if(last)stroke(last,point(ev));error.textContent='';}catch(err){showStudioError(error,err);}finally{active=null;start=last=null;render();}});
   preview.addEventListener('lostpointercapture',()=>{active=null;start=last=null;render();});
   actions.append(cancel,reset,apply);form.append(title,note,info,controls,position,preview,error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>{rasterBusy=false;dialog.remove();},{once:true});
   form.addEventListener('submit',ev=>{ev.preventDefault();try{if(exporting||active!==null||environmentDrafts.get(layer)!==before)throw Error('Stale environment draft');if(!sameEnvironmentDraft(draft,before)&&edits.commit<EnvironmentDraft>([{id:ENV_LAYERS.indexOf(layer)+1,before,after:draft}],applyEnvironment)){dialog.close();refreshAfterTransaction();}}catch(err){showStudioError(error,err);}});
   render();installStudioValidation(dialog,t);dialog.showModal();return;
  }catch(err){status.textContent=String(err);}rasterBusy=false;
 }
 function placementReady(){return canEdit&&!exporting&&!envBusy&&!rasterDraft.size&&!newProvince&&!mergedProvince&&!stateStructureChanged()&&!regionStructureChanged();}
 function applyPlacement(entries:readonly EditReplacement<string>[]){
  const ready=prepareReplacements(entries,id=>currentPlacement.get(PLACEMENT_PATHS[id-1]),e=>{const path=PLACEMENT_PATHS[e.id-1];if(!path||!originalPlacement.has(path)||e.after.length>16*1024*1024)throw Error('Invalid placement transaction');return {path,raw:e.after};});
  for(const e of ready)currentPlacement.set(e.path,e.raw);
 }
 async function openPlacement(path:PlacementPath,p:Province){
  if(!placementReady()||rasterBusy){status.textContent=t('Placement editing requires unchanged province and membership geometry.');return;}
  rasterBusy=true;
  try{
   if(!originalPlacement.has(path)){const raw=await invoke<string>('read_vanilla_source',{path});originalPlacement.set(path,raw);currentPlacement.set(path,raw);}
   if(!rasterGrid)rasterGrid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);
   if(!placementReady()){rasterBusy=false;return;}
   const grid=rasterGrid,before=currentPlacement.get(path)!,original=originalPlacement.get(path)!;
   const ctx:PlacementContext={width:b.width,height:b.height,states:new Set(Object.values(b.states).map(e=>e.id)),regions:new Set(Object.values(b.regions).map(e=>e.id)),provinces:new Set(byId.keys()),land:rasterLand,at:(x,y)=>grid.ids[y*grid.width+x],stateOf:id=>byId.get(id)?.state};
   const ambient=path===PLACEMENT_PATHS[3],city=path===PLACEMENT_PATHS[4],building=path===PLACEMENT_PATHS[0],unit=path===PLACEMENT_PATHS[1];
   const objects=ambient?ambientObjects(before):[],groups=city?cityGroups(before):[],rows=ambient||city?[]:placementRows(before).filter(r=>Number(r.fields[0])===(building?p.state:unit?p.id:p.region));
   const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
   const form=document.createElement('form');form.className='v-transfer-form';
   const title=document.createElement('h2');title.textContent=t('Edit map placement')+' · '+path;
   const picker=document.createElement('select');
   const add=(value:string,label:string)=>{const o=document.createElement('option');o.value=value;o.textContent=label;picker.append(o);};
   if(!ambient&&!city)add('','Add record');
   if(ambient)objects.forEach((r,i)=>add(String(i),r.type+' · '+r.name+' · '+r.position.join(' ')));
   else if(city)groups.forEach((r,i)=>add(String(i),'Palette '+r.color+' · '+r.density));
   else rows.forEach((r,i)=>add(String(i),'#'+r.line+' · '+r.raw));
   const input=document.createElement('textarea');input.rows=3;input.spellcheck=false;
   const op=document.createElement('select');for(const [value,label] of [['move','Apply'],...(city?[]:ambient?[['copy','Duplicate object'],['delete','Remove record']]:[['delete','Remove record']])]){const o=document.createElement('option');o.value=value;o.textContent=t(label);op.append(o);}
   const note=document.createElement('p');note.className='v-state-note';note.textContent=t(city?'Edit density only; meshes and palette groups are preserved.':ambient?'Position X Y Z; rotation X Y Z. Duplicate uses the same model type. Frame and wind are protected.':'Edit native semicolon fields. X/Z are world coordinates; height and rotation are explicit. Existing model types only.');
   const point=anchor(p.id),x=point?Math.floor(point[0])+.5:0.5,z=point?b.height-Math.floor(point[1])-.5:0.5;
   const defaults=building?[p.state,placementRows(original).find(r=>r.fields[1]==='air_base')?.fields[1]??placementRows(original)[0]?.fields[1]??'',x,10,z,0,0].join(';'):unit?[p.id,0,x,10,z,0,0].join(';'):[p.region,x,10,z,'small'].join(';');
   const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
   const actions=document.createElement('div');actions.className='v-state-dialog-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
   const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
   const center=document.createElement('button');center.type='button';center.textContent=t('Use selected province position');center.disabled=city;
   const size=128,preview=document.createElement('canvas');preview.width=preview.height=size;preview.className='v-raster-canvas';preview.hidden=city;preview.setAttribute('aria-label',t('Placement pixel preview'));
   const context=preview.getContext('2d');if(!context&&!city)throw Error('Canvas unavailable');
   let ox=0,oy=0;const clamp=(v:number,max:number)=>Math.max(0,Math.min(Math.max(0,max-size),Math.floor(v)));
   function move(px:number,py:number){ox=clamp(px-size/2,grid.width);oy=clamp(py-size/2,grid.height);}
   function coordinates(){const f=input.value.split(';').map(s=>s.trim());const a=ambient?(f[0]??'').split(/\s+/):f.slice(building||unit?2:1,building||unit?5:4);return [Number(a[0]),Number(a[2])] as const;}
   function renderPreview(){if(city||!context)return;const img=context.createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){const px=ox+i,py=oy+j,k=(j*size+i)*4;if(px>=grid.width||py>=grid.height)continue;const q=byId.get(grid.ids[py*grid.width+px]),rgb=q?parseInt(q.rgb.slice(1),16):0;img.data[k]=q?.id===p.id?215:rgb>>>16;img.data[k+1]=q?.id===p.id?184:(rgb>>>8)&255;img.data[k+2]=q?.id===p.id?90:rgb&255;img.data[k+3]=255;}
    context.putImageData(img,0,0);const [wx,wz]=coordinates(),mx=Math.floor(wx)-ox,my=grid.height-1-Math.floor(wz)-oy;
    if(Number.isFinite(mx)&&Number.isFinite(my)&&mx>=0&&my>=0&&mx<size&&my<size){context.strokeStyle='#000';context.lineWidth=3;context.strokeRect(mx-3,my-3,7,7);context.strokeStyle='#fff';context.lineWidth=1;context.strokeRect(mx-3,my-3,7,7);}
   }
   function assignPosition(wx:number,wz:number){if(input.disabled||city)return;const parts=input.value.split(';').map(s=>s.trim());if(ambient){const a=parts[0].split(/\s+/);if(a.length===3){a[0]=String(wx);a[2]=String(wz);parts[0]=a.join(' ');}}else{const i=building||unit?2:1;parts[i]=String(wx);parts[i+2]=String(wz);}input.value=parts.join(';');renderPreview();}
   center.addEventListener('click',()=>{move(x,grid.height-z);assignPosition(x,z);});
   const pan=document.createElement('div');pan.className='v-raster-controls';pan.hidden=city;
   for(const [label,dx,dy] of [['←',-64,0],['↑',0,-64],['↓',0,64],['→',64,0]] as const){const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>{ox=clamp(ox+dx,grid.width);oy=clamp(oy+dy,grid.height);renderPreview();});pan.append(button);}
   preview.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;const r=preview.getBoundingClientRect(),px=ox+Math.floor((ev.clientX-r.left)*size/r.width),py=oy+Math.floor((ev.clientY-r.top)*size/r.height);if(px>=0&&px<grid.width&&py>=0&&py<grid.height)assignPosition(px+.5,grid.height-py-.5);});
   input.addEventListener('input',renderPreview);
   function refresh(){const i=Number(picker.value);input.value=ambient?objects[i]?.position.join(' ')+';'+objects[i]?.rotation.join(' '):city?groups[i]?.density??'':picker.value===''?defaults:rows[i]?.raw??'';op.value='move';input.disabled=false;apply.disabled=ambient&&!objects.length||city&&!groups.length;const [wx,wz]=coordinates();move(Number.isFinite(wx)?wx:x,Number.isFinite(wz)?grid.height-wz:grid.height-z);renderPreview();}
   picker.addEventListener('change',refresh);op.addEventListener('change',()=>{input.disabled=op.value==='delete';});refresh();
   actions.append(cancel,apply);form.append(title,note,picker,op,input,center,pan,preview,error,actions);picker.setAttribute('aria-label',t('Placement record'));referenceSearch(picker,t);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>{rasterBusy=false;dialog.remove();},{once:true});
   form.addEventListener('submit',ev=>{ev.preventDefault();try{
    if(!placementReady()||currentPlacement.get(path)!==before)throw Error('Stale placement source');
    const i=Number(picker.value),value=input.value.trim();let next:string;
    if(ambient){const r=objects[i];if(!r)throw Error('Select object');const parts=value.split(';').map(s=>s.trim().split(/\s+/));next=patchAmbient(before,r,parts[0]??[],parts[1]??[],op.value as 'move'|'copy'|'delete',ctx);}
    else if(city)next=patchCityDensity(before,i,value);
    else{const r=picker.value===''?undefined:rows[i];if(op.value==='delete'&&!r)throw Error('Select existing row');if(op.value!=='delete')validatePlacementRow(path,value,ctx,original,r);next=patchPlacementRow(before,r?.line??null,op.value==='delete'?null:value);if(!placementRows(next).length)throw Error('Cannot empty placement file');}
    if(next===before){dialog.close();return;}
    if(edits.commit([{id:PLACEMENT_PATHS.indexOf(path)+1,before,after:next}],applyPlacement)){dialog.close();refreshAfterTransaction();}
   }catch(err){showStudioError(error,err);}});installStudioValidation(dialog,t);dialog.showModal();return;
  }catch(err){status.textContent=String(err);}rasterBusy=false;
 }
 function placementActions(p:Province){
  if(!canEdit)return;const bar=document.createElement('div');bar.className='v-raster-controls';
  for(const [i,path] of PLACEMENT_PATHS.entries()){if(i===0&&p.state===null||inventory&&!inventory.files.some(f=>f.path===path))continue;const button=document.createElement('button');button.type='button';button.textContent=t(['Building placements','Unit positions','Weather positions','Ambient objects','City density'][i]);button.disabled=!placementReady();button.addEventListener('click',()=>void openPlacement(path,p));bar.append(button);}
  inspectTarget.append(bar);
 }
 function environmentActions(p:Province){
  if(!canEdit)return;const bar=document.createElement('div');bar.className='v-raster-controls';
  for(const layer of ENV_LAYERS){if(layer==='cities'&&inventory&&!inventory.files.some(f=>f.path==='map/cities.bmp'))continue;const button=document.createElement('button');button.type='button';const count=environmentDrafts.get(layer)!.size;button.textContent=t('Edit '+layer)+(count?' · '+count.toLocaleString()+' px':'');button.addEventListener('click',()=>void openEnvironmentEditor(layer,p));bar.append(button);}
  inspectTarget.append(bar);
 }
 function applyRasterReplacement(entries:readonly EditReplacement<RasterDraft>[]){
  if(!rasterGrid)throw Error('Raster source unavailable');
  const ready=prepareReplacements(entries,()=>rasterDraft,e=>{validateRasterDraft(rasterGrid!,e.after,rasterLand,rasterAreas);validateRasterConnectivity(rasterGrid!,e.after);return e.after;});
  if(ready.length!==1||envBusy)throw Error('Invalid or busy raster transaction');
  const next=ready[0],result=rebuildRasterGeometry(rasterGrid,next,originalGeometry,originalInterfaces);
  const dirty=new Set([...changedGeometryIds,...result.geometry.keys()]);
  const prepared=[...dirty].map(id=>{const p=byId.get(id),g=result.geometry.get(id)??originalGeometry.get(id);if(!p||!g)throw Error('Missing province geometry');return {p,g,box:bounds(g.path)};});
  const sp:[number,number][]=[],rp:[number,number][]=[];
  for(const e of result.boundaries){const a=byId.get(e.a),z=byId.get(e.b);if(!a||!z)continue;if(a.state!==null&&z.state!==null&&a.state!==z.state)sp.push([a.state,z.state]);if(a.region!==z.region)rp.push([a.region,z.region]);}
  const sc=adjacentPalette(Object.values(b.states).map(s=>s.id),sp),rc=adjacentPalette(Object.values(b.regions).map(s=>s.id),rp);
  for(const {p,g,box} of prepared){p.path=g.path;p.area=g.area;provinceBounds.set(p.id,box);}
  b.boundaries=result.boundaries;changedGeometryIds=new Set(result.geometry.keys());rasterDraft=next;
  stateColors.clear();for(const [id,c] of sc)stateColors.set(id,c);
  regionColors.clear();for(const [id,c] of rc)regionColors.set(id,c);
  anchors.clear();overlayDirty=true;bordersDirty=true;geometryDirty=true;fillMode=null;
  invalidateGeometryAnalysis();
 }
 async function openRasterEditor(p:Province){
  if(!canEdit||exporting||rasterBusy||envBusy||p.kind!=='land')return;
  if(newProvince||mergedProvince||transportChanges().length||placementChanges().length){status.textContent=t('Undo province identity or transport changes before using the pixel brush.');return;}
  rasterBusy=true;
  try{
   if(!rasterGrid)rasterGrid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);
   if(exporting){rasterBusy=false;return;}
   const grid=rasterGrid,before=rasterDraft;let draft=new Map(before);
   const start=firstBoundary(grid,draft,rasterLand,p.id);if(start===undefined)throw Error('No editable inland boundary for this province');
   const size=128;let ox=Math.max(0,Math.min(grid.width-size,start%grid.width-Math.floor(size/2))),oy=Math.max(0,Math.min(grid.height-size,Math.floor(start/grid.width)-Math.floor(size/2)));
   const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
   const form=document.createElement('form');form.className='v-transfer-form';
   const title=document.createElement('h2');title.textContent=t('Edit province pixels');
   const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Paint inland boundary pixels into the selected province. Apply rebuilds atlas geometry. Review connectivity and placements in game.');
   const info=document.createElement('p');const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
   const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;canvas.className='v-raster-canvas';canvas.setAttribute('aria-label',t('Province pixel preview'));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   const controls=document.createElement('div');controls.className='v-raster-controls';
   const brushLabel=document.createElement('label');brushLabel.textContent=t('Brush radius');const brush=document.createElement('input');brush.type='range';brush.min='1';brush.max='12';brush.value='2';brushLabel.append(brush);controls.append(brushLabel);
   const colors=new Map(b.provinces.map(q=>[q.id,parseInt(q.rgb.slice(1),16)]));
   const actions=document.createElement('div');actions.className='v-state-dialog-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
   const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
   function render(){
    const image=ctx!.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const wx=ox+x,wy=oy+y,j=(y*size+x)*4;if(wx>=grid.width||wy>=grid.height)continue;
     const i=wy*grid.width+wx,id=pixelAt(grid,draft,i),rgb=colors.get(id)??0;
     image.data[j]=id===p.id?255:rgb>>>16;image.data[j+1]=id===p.id?205:(rgb>>>8)&255;image.data[j+2]=id===p.id?75:rgb&255;image.data[j+3]=255;
    }
    ctx!.putImageData(image,0,0);
    info.textContent=t('Province ID')+' '+p.id+' · '+ox+', '+oy+' · '+t('Changed pixels')+': '+draft.size;
    apply.disabled=draft.size===before.size&&[...draft].every(([i,id])=>before.get(i)===id);
   }
   for(const [label,dx,dy] of [['←',-64,0],['↑',0,-64],['↓',0,64],['→',64,0]] as const){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.addEventListener('click',()=>{ox=Math.max(0,Math.min(Math.max(0,grid.width-size),ox+dx));oy=Math.max(0,Math.min(Math.max(0,grid.height-size),oy+dy));render();});controls.append(button);
   }
   function paint(ev:PointerEvent){const rect=canvas.getBoundingClientRect(),x=ox+Math.floor((ev.clientX-rect.left)*size/rect.width),y=oy+Math.floor((ev.clientY-rect.top)*size/rect.height);try{draft=paintBoundary(grid,draft,rasterLand,rasterAreas,p.id,x,y,Number(brush.value));error.textContent='';render();}catch(err){showStudioError(error,err);}}
   canvas.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;canvas.setPointerCapture(ev.pointerId);paint(ev);});
   canvas.addEventListener('pointermove',ev=>{if(ev.buttons&1)paint(ev);});
   actions.append(cancel,apply);form.append(title,note,info,controls,canvas,error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>{rasterBusy=false;dialog.remove();},{once:true});
   form.addEventListener('submit',ev=>{ev.preventDefault();try{if(exporting||rasterDraft!==before)throw Error('Stale raster draft');if(edits.commit<RasterDraft>([{id:1,before,after:draft}],applyRasterReplacement)){dialog.close();refreshAfterTransaction();}}catch(err){if(err instanceof Error&&err.message==='Pixel edits increase disconnected province components')error.textContent=t(err.message);else showStudioError(error,err);}});
   render();installStudioValidation(dialog,t);dialog.showModal();return;
  }catch(err){status.textContent=String(err);}
  rasterBusy=false;
 }
 function hasSessionChanges(ignoreCountryDrafts=false){return sharedScriptEdits.length+contentEdits.length+gfxEdits.length+(ignoreCountryDrafts?0:createdCountries.size+ideologyDrafts.length)+(advisorCategoryDraft?1:0)+unitTraitDrafts.length+countryTraitDrafts.length+characterDrafts.length+originalCharacterDrafts.length+ideologyFactionNames.length+ideologyAttributeEdits.length+ideologyIcons.length+ideologyModifierEdits.length+ideologyRuleEdits.length+ideologyTypeExtensions.length+ideologyLocEdits.length+ideologyColorEdits.length+countryReferenceDrafts.length+countryPoliticsDrafts.length+countryFlagDrafts.length+countryCultureDrafts.length+countryNameEdits.length+(countryColorDraft?1:0)+countryChanges().length+placementChanges().length+changedStates().filter(e=>!ignoreCountryDrafts||countryStateProjection.get(e.id)!==e).length+deletedStates().length+regionChanges().length+transportChanges().length+environmentEditCount()+changedDefinitions(originalDefinitions,currentDefinitions).length+rasterDraft.size>0;}
 // Optional read-only impact review; does not change native planners or imply full reference coverage.
 function mountProvinceImpact(p:Province,grid:Grid,selection:()=>SplitRect|null,whole=false){
  const root=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');
  root.className='studio-province-impact';head.textContent=t('Province reference impact');root.append(head,body);
  let started=false,loading=false;const scans=new Map<ImpactPlacementKind,PlacementImpactScan|null>();
  const sources=[['buildings','map/buildings.txt'],['unitstacks','map/unitstacks.txt']] as const;
  function refresh(){
   if(!root.open)return;body.replaceChildren();
   const row=(key:string,value:string|number)=>{const line=document.createElement('div');line.className='v-field';const a=document.createElement('span'),z=document.createElement('span');a.textContent=t(key);z.textContent=String(value);line.append(a,z);body.append(line);};
   const note=(message:string)=>{const n=document.createElement('small');n.textContent=t(message);body.append(n);};
   note('Reference counts are observed records, not complete dependencies. No references are moved automatically.');
   const d=p.state===null?undefined:data.get(p.state);
   row('Railway paths',rails===null?t('Not loaded'):(railByProvince.get(p.id)??[]).length);
   row('Supply records',supply===null?t('Not loaded'):(supplyByProvince.get(p.id)??[]).length);
   row('Special adjacency references',special===null?t('Not loaded'):(specialByProvince.get(p.id)??[]).length);
   if(transportParseIssues)note('Transport data has unresolved rows.');
   row('Direct victory point reference',d?d.vp.has(p.id)?1:0:t('Not loaded'));
   row('Province facility types',d?(d.provinceBuildings.get(p.id)?.size??0):t('Not loaded'));
   row('Loaded victory point name catalogs',vpNameCatalogs.size?[...vpNameCatalogs.values()].filter(cat=>cat.has(p.id)).length:t('Not loaded'));
   if(d&&(d.issues.length||d.unresolvedHistory))note('State history contains unresolved or conditional records.');
   if(loading)note('Reading placement references…');
   for(const [kind,path] of sources){
    if(!scans.has(kind))continue;
    const scan=scans.get(kind),title=document.createElement('h3');title.textContent=path;body.append(title);
    if(!scan){note('Source unavailable; placement impact unknown.');continue;}
    const counts=placementImpactCounts(scan,selection(),whole);
    row('Explicit province references',counts.direct);
    row('Coordinates in changed area',whole||selection()?counts.coordinates:t('Select an area'));
    if(whole||selection())row('References also in changed area',counts.overlap);
    if(counts.candidateLines.length)row('Candidate source lines (first 12)',counts.candidateLines.join(', '));
    if(scan.invalid||scan.outside)row('Unresolved or out-of-map rows',scan.invalid+scan.outside);
   }
   note('Coordinate candidates use the editor projection, not game-engine validation.');
   note('Events, focus, decisions, dated history and other script references still require review.');
  }
  root.addEventListener('toggle',async()=>{
   if(!root.open)return;
   if(!started){started=true;loading=true;refresh();
    await Promise.all(sources.map(async ([kind,path])=>{
     try{const raw=await invoke<string>('read_vanilla_source',{path});if(typeof raw!=='string'||raw.length>16*1024*1024)throw Error('Placement source limit');scans.set(kind,scanPlacementImpact(raw,kind,p.id,grid));}
     catch{scans.set(kind,null);}
    }));loading=false;
   }
   refresh();
  });
  return {root,refresh};
 }
 async function openNewProvince(p:Province){
  if(!canEdit||exporting||rasterBusy||envBusy||p.kind!=='land'||p.state===null)return;
  if(splitBlocked(p)){status.textContent=t('Split an original province; undo incompatible edits or the split limit first.');return;}
  rasterBusy=true;
  try{
   if(!rasterGrid)rasterGrid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);
   if(exporting||splitBlocked(p)){rasterBusy=false;return;}
   const originalGrid=rasterGrid,grid=effectiveGrid(originalGrid,rasterDraft),previous=newProvince,previousPlans=splitPlans(),size=128,box=provinceBounds.get(p.id)!;
   let ox=Math.max(0,Math.min(Math.max(0,grid.width-size),Math.floor((box[0]+box[2]-size)/2))),oy=Math.max(0,Math.min(Math.max(0,grid.height-size),Math.floor((box[1]+box[3]-size)/2)));
   let selection:SplitRect|null=null,start:{x:number;y:number}|null=null,busy=false;
   const impact=mountProvinceImpact(p,grid,()=>selection);
   const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
   const form=document.createElement('form');form.className='v-transfer-form';
   const title=document.createElement('h2');title.textContent=t('Create province');
   const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Drag a rectangle within the source province. The new province inherits the current state and region and original terrain and continent. Apply to the atlas and export with other edits. Review external positions and references.');
   const info=document.createElement('p'),error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
   const controls=document.createElement('div');controls.className='v-raster-controls';
   const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;canvas.className='v-raster-canvas';canvas.setAttribute('aria-label',t('Select new province area'));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   const colors=new Map(b.provinces.map(q=>[q.id,parseInt(q.rgb.slice(1),16)]));
   const actions=document.createElement('div');actions.className='v-state-dialog-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
   const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Create province');
   function render(){
    const image=ctx!.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const wx=ox+x,wy=oy+y,j=(y*size+x)*4;if(wx>=grid.width||wy>=grid.height)continue;
     const id=grid.ids[wy*grid.width+wx],rgb=colors.get(id)??0;
     const chosen=selection&&wx>=selection.x&&wx<selection.x+selection.width&&wy>=selection.y&&wy<selection.y+selection.height;
     image.data[j]=chosen?255:id===p.id?90:rgb>>>16;image.data[j+1]=chosen?190:id===p.id?180:(rgb>>>8)&255;image.data[j+2]=chosen?45:id===p.id?240:rgb&255;image.data[j+3]=255;
    }
    ctx!.putImageData(image,0,0);
    apply.disabled=true;error.textContent='';
    info.textContent=t('Province ID')+' '+p.id+' · '+ox+', '+oy;
    if(selection){info.textContent+=' · '+selection.width+' × '+selection.height;try{validateSplitRectangle(grid,p.id,p.area,new Set([...rasterLand,...previousPlans.map(p=>p.id)]),selection);apply.disabled=busy;}catch(err){showStudioError(error,err);}}
   }
   for(const [label,dx,dy] of [['←',-64,0],['↑',0,-64],['↓',0,64],['→',64,0]] as const){
    const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>{if(busy)return;ox=Math.max(0,Math.min(Math.max(0,grid.width-size),ox+dx));oy=Math.max(0,Math.min(Math.max(0,grid.height-size),oy+dy));render();});controls.append(button);
   }
   function point(ev:PointerEvent){const r=canvas.getBoundingClientRect();return {x:ox+Math.max(0,Math.min(size-1,Math.floor((ev.clientX-r.left)*size/r.width))),y:oy+Math.max(0,Math.min(size-1,Math.floor((ev.clientY-r.top)*size/r.height)))};}
   canvas.addEventListener('pointerdown',ev=>{if(busy||ev.button!==0)return;canvas.setPointerCapture(ev.pointerId);start=point(ev);selection=rectangleFromPoints(start,start);render();impact.refresh();});
   canvas.addEventListener('pointermove',ev=>{if(start&&!busy){selection=rectangleFromPoints(start,point(ev));render();}});
   canvas.addEventListener('pointerup',ev=>{if(start&&!busy){selection=rectangleFromPoints(start,point(ev));start=null;render();impact.refresh();}});canvas.addEventListener('pointercancel',()=>{start=null;});
   actions.append(cancel,apply);form.append(title,note,info,controls,canvas,impact.root,error,actions);dialog.append(form);document.body.append(dialog);
   dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});dialog.addEventListener('close',()=>{rasterBusy=false;dialog.remove();},{once:true});
   form.addEventListener('submit',async ev=>{ev.preventDefault();if(busy||!selection||splitBlocked(p)||p.state===null)return;
    try{validateSplitRectangle(grid,p.id,p.area,new Set([...rasterLand,...previousPlans.map(p=>p.id)]),selection);busy=true;cancel.disabled=apply.disabled=true;
     const nativeState=[...originalStates.values()].find(e=>e.members.includes(p.id)),beforeState=state(p),beforeRegion=b.regions[String(p.region)];
     if(!nativeState||!beforeState||!beforeRegion||beforeState.lossy_utf8||beforeRegion.lossy_utf8)throw Error('Original and current memberships required');
     const originalDefinition=originalDefinitions.get(p.id);if(!originalDefinition)throw Error('Stale new province definition');
     const request={source:p.id,state:nativeState.id,region:p.region,rect:{...selection}};
     const plan=await invoke<SplitPlan>('plan_new_province',{...request,previous:previousPlans});
     validateSplitPlan(plan,{...request,...originalDefinition},b.provinces);
     if(newProvince!==previous||exporting||state(p)!==beforeState||b.regions[String(p.region)]!==beforeRegion||byId.has(plan.id)||b.provinces.some(q=>q.rgb.toLowerCase()===plan.rgb.toLowerCase()))throw Error('Stale or duplicate new province plan');
     const plans=[...previousPlans,plan],draft=splitBatchDraft(originalGrid,plans,splitBaseline()),geometry=rebuildRasterGeometry(originalGrid,draft,originalGeometry,originalInterfaces,new Set(plans.map(p=>p.id))),shape=geometry.geometry.get(plan.id);
     if(!shape)throw Error('Missing new geometry');
     const a=appendProvinceMember(beforeState.raw,'state',beforeState.id,beforeState.members,p.id,plan.id),z=appendProvinceMember(beforeRegion.raw,'strategic_region',beforeRegion.id,beforeRegion.members,p.id,plan.id);
     const afterState:Entity={...beforeState,...a,...directFields(a.raw,beforeState.id)},afterRegion:Entity={...beforeRegion,...z};
     const province:Province={...p,id:plan.id,rgb:plan.rgb,terrain:plan.terrain,continent:plan.continent,coastal:'false',area:shape.area,path:shape.path};
     const next:NewProvinceSession={previous,plan,province,source:p,beforeState,afterState,beforeRegion,afterRegion,draft,geometry};
     if(edits.commit<NewProvinceSession|undefined>([{id:plan.id,before:previous,after:next}],applyNewProvince)){selection=null;dialog.close();selected=plan.id;refreshAfterTransaction();}
    }catch(err){showStudioError(error,err);}finally{busy=false;cancel.disabled=false;apply.disabled=!selection;}
   });
   render();installStudioValidation(dialog,t);dialog.showModal();return;
  }catch(err){status.textContent=String(err);}rasterBusy=false;
 }
 async function openProvinceMerge(p:Province){
  if(!canEdit||exporting||rasterBusy||envBusy||p.kind!=='land'||p.state===null)return;
  if(hasSessionChanges()){status.textContent=t('Merge requires an unchanged session.');return;}
  if(b.provinces.some(q=>q.id>p.id)){status.textContent=t('Only the highest defined land province ID can be removed.');return;}
  const e=state(p),r=b.regions[String(p.region)],definition=currentDefinitions.get(p.id);
  if(!e||!r||!definition||e.lossy_utf8||r.lossy_utf8)return;
  const candidates=[...(neighbors.get(p.id)??[])].map(id=>byId.get(id)).filter((q):q is Province=>!!q&&q.kind==='land'&&q.state===p.state&&q.region===p.region);
  if(!candidates.length){status.textContent=t('No adjacent province in the same state and region.');return;}
  rasterBusy=true;
  try{
   if(!rasterGrid)rasterGrid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);
   if(exporting||hasSessionChanges()){rasterBusy=false;return;}
   const grid=rasterGrid;
   const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
   const form=document.createElement('form');form.className='v-transfer-form';
   const title=document.createElement('h2');title.textContent=t('Merge and remove province')+' '+p.id;
   const target=document.createElement('select');target.setAttribute('aria-label',t('Destination province'));
   for(const q of candidates){const o=document.createElement('option');o.value=String(q.id);o.textContent=String(q.id)+' · '+q.terrain;target.append(o);}
   const note=document.createElement('p');note.className='v-state-note';note.textContent=t('All source pixels move to the destination; the source ID is removed. Possible external references block the merge. Unscanned references still require manual review.');
   const ack=document.createElement('input');ack.type='checkbox';const ackLabel=document.createElement('label');ackLabel.append(ack,document.createTextNode(t('I accept removing the source province definition')));
   const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
   const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Merge and remove province');apply.disabled=true;
   ack.addEventListener('change',()=>{apply.disabled=!ack.checked;});
   const impact=mountProvinceImpact(p,grid,()=>null,true);
   const actions=document.createElement('div');actions.className='v-state-dialog-actions';actions.append(cancel,apply);form.append(title,target,note,impact.root,ackLabel,error,actions);referenceSearch(target,t);dialog.append(form);document.body.append(dialog);
   let busy=false;dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});dialog.addEventListener('close',()=>{rasterBusy=false;dialog.remove();},{once:true});
   form.addEventListener('submit',async ev=>{ev.preventDefault();if(busy||!ack.checked||hasSessionChanges())return;
    try{
     const q=candidates.find(q=>q.id===Number(target.value));if(!q||p.state===null)throw Error('Invalid destination');
     busy=true;cancel.disabled=apply.disabled=true;target.disabled=ack.disabled=true;
     const plan=await invoke<MergePlan>('plan_merge_province',{source:p.id,target:q.id,state:p.state,region:p.region});
     if(hasSessionChanges()||exporting||state(p)!==e||b.regions[String(p.region)]!==r||plan.source!==p.id||plan.target!==q.id||plan.state!==p.state||plan.region!==p.region)throw Error('Stale merge plan');
     const draft=mergeDraft(grid,plan,rasterLand),geometry=rebuildRasterGeometry(grid,draft,originalGeometry,originalInterfaces,new Set(),new Set([p.id]));
     const a=removeProvinceMember(e.raw,'state',e.id,e.members,p.id,q.id),z=removeProvinceMember(r.raw,'strategic_region',r.id,r.members,p.id,q.id);
     const next:MergeSession={plan,source:p,target:q,beforeState:e,afterState:{...e,...a,...directFields(a.raw,e.id)},beforeRegion:r,afterRegion:{...r,...z},draft,geometry,index:b.provinces.indexOf(p),definition};
     if(edits.commit<MergeSession|undefined>([{id:p.id,before:undefined,after:next}],applyMergedProvince)){dialog.close();selected=q.id;refreshAfterTransaction();}
    }catch(err){showStudioError(error,err);}finally{busy=false;cancel.disabled=false;target.disabled=ack.disabled=false;apply.disabled=!ack.checked;}
   });installStudioValidation(dialog,t);dialog.showModal();return;
  }catch(err){status.textContent=String(err);}rasterBusy=false;
 }
 function applyRegionReplacement(entries:readonly EditReplacement<Entity|undefined>[]){
  const ready=prepareReplacements(entries,id=>b.regions[String(id)],entry=>{
   const {id,before,after}=entry;
   if(!before&&!after||before&&before.id!==id||after&&after.id!==id||before&&after&&before.source!==after.source)throw Error('Invalid region transaction');
   if(!before&&after&&after.source!==(originalRegions.get(id)?.source??'map/strategicregions/'+id+'-Editor.txt'))throw Error('Invalid new region path');
   if(after)readRegion(after.raw,id);return entry;
  });
  const topology=ready.some(e=>!e.before||!e.after||e.before.members.length!==e.after.members.length||e.before.members.some((id,i)=>id!==e.after!.members[i]));
  if(topology&&placementChanges().length)throw Error('Undo placement edits before changing region membership');
  const moves=topology?regionTopology(ready,id=>byId.get(id),id=>b.states[String(id)]?.members??[]):new Map<number,number>();
  for(const [id,r] of moves)byId.get(id)!.region=r;
  for(const {id,after} of ready){if(after)b.regions[String(id)]=after;else delete b.regions[String(id)];weatherCache.delete(id);}
  if(topology){const pairs:[number,number][]=[];for(const e of b.boundaries){const p=byId.get(e.a),q=byId.get(e.b);if(p&&q&&p.region!==q.region)pairs.push([p.region,q.region]);}const colors=adjacentPalette(Object.values(b.regions).map(r=>r.id),pairs);regionColors.clear();for(const [id,c] of colors)regionColors.set(id,c);bordersDirty=true;}
  overlayDirty=true;
 }
 function openRegionStructure(e:Entity){
  if(!canEdit||exporting||e.lossy_utf8||newProvince||mergedProvince||!e.members.length)return;
  const kinds=new Set(e.members.map(id=>byId.get(id)?.kind==='land'?'land':'water'));if(kinds.size!==1){status.textContent=t('Mixed land and water region is read-only for topology.');return;}
  const sea=kinds.has('water'),units=new Map<number,number[]>();
  for(const id of e.members){const p=byId.get(id);if(!p||!sea&&p.state===null)continue;const key=sea?id:p.state!;const members=sea?[id]:b.states[String(key)]?.members;if(members?.length&&members.every(n=>byId.get(n)?.region===e.id))units.set(key,members);}
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const title=document.createElement('h2');title.textContent=t('Strategic region structure')+' · '+label(e);
  const operation=document.createElement('select');for(const [value,name] of [['move','Transfer selected members'],['split','Create region from selection'],['merge','Merge and remove region']]){const o=document.createElement('option');o.value=value;o.textContent=t(name);operation.append(o);}
  const target=document.createElement('select');
  const targets=Object.values(b.regions).filter(r=>r.id!==e.id&&!r.lossy_utf8&&r.members.length&&r.members.every(id=>(byId.get(id)?.kind==='land')!==sea));
  for(const r of targets){const o=document.createElement('option');o.value=String(r.id);o.textContent=r.id+' · '+label(r);target.append(o);}
  const picks=document.createElement('fieldset');picks.className='v-split-picks';const checks=new Map<number,HTMLInputElement>();
  for(const [id] of units){const row=document.createElement('label'),c=document.createElement('input');c.type='checkbox';row.append(c,document.createTextNode(sea?String(id):id+' · '+label(b.states[String(id)])));picks.append(row);checks.set(id,c);}
  const name=document.createElement('input');name.placeholder=t('English name');
  const ack=document.createElement('input');ack.type='checkbox';const ackRow=document.createElement('label');ackRow.append(ack,document.createTextNode(t('Discard source region properties on merge')));
  const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Land moves by whole state; water by province. New regions copy weather and naval terrain. Only the highest active region may be removed. External references require review.');
  const error=document.createElement('p');error.className='v-transfer-error';
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
  const refresh=()=>{target.hidden=operation.value==='split';name.hidden=operation.value!=='split';picks.hidden=operation.value==='merge';ackRow.hidden=operation.value!=='merge';};operation.addEventListener('change',refresh);refresh();
  actions.append(cancel,apply);form.append(title,operation,target,picks,name,ackRow,note,error,actions);const memberSearch=memberFilter(picks,checks,t);memberSearch.hidden=picks.hidden;operation.addEventListener('change',()=>{memberSearch.hidden=picks.hidden;});referenceSearch(target,t);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   if(exporting||newProvince||mergedProvince||b.regions[String(e.id)]!==e)throw Error('Stale region structure');
   const op=operation.value,ids=op==='merge'?[...e.members]:[...checks].filter(([,c])=>c.checked).flatMap(([id])=>units.get(id)!);
   if(!ids.length||op!=='merge'&&ids.length>=e.members.length)throw Error('Choose a nonempty proper subset');
   const make=(entity:Entity,patch:{raw:string;members:number[]}):Entity=>({...entity,...patch,fields:regionFields(patch.raw)});
   let entries:EditReplacement<Entity|undefined>[];
   if(op==='split'){
    if([...originalRegions.keys()].some(id=>!b.regions[String(id)]))throw Error('Undo original region deletion before creation');
    const id=Math.max(0,...originalRegions.keys(),...Object.values(b.regions).map(r=>r.id))+1;
    const value=name.value.trim();if(!validStateName(value)||!regionNameCatalogs.has('english')||[...regionNameCatalogs.values()].some(c=>c.has(id)))throw Error('Invalid name or next region localisation collision');
    const patch=newRegion(e,id,ids,sea),next:Entity={...e,...patch,id,name:'STRATEGICREGION_'+id,source:'map/strategicregions/'+id+'-Editor.txt',fields:regionFields(patch.raw),history:[],nameOverrides:{english:value}};
    entries=[{id:e.id,before:e,after:make(e,regionMembers(e,e.members.filter(id=>!ids.includes(id))))},{id,before:undefined,after:next}];
   }else{
    const r=b.regions[target.value];if(!r||!targets.includes(r))throw Error('Invalid target region');
    if(op==='merge'&&(!ack.checked||Object.values(b.regions).some(r=>r.id>e.id)))throw Error('Highest region and explicit confirmation required');
    entries=[{id:e.id,before:e,after:op==='merge'?undefined:make(e,regionMembers(e,e.members.filter(id=>!ids.includes(id))))},{id:r.id,before:r,after:make(r,regionMembers(r,[...r.members,...ids]))}];
   }
   if(edits.commit(entries,applyRegionReplacement)){dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function openRegionWeather(e:Entity){
  if(!canEdit||exporting||e.lossy_utf8)return;
  let slots:ReturnType<typeof weatherSlots>;try{slots=weatherSlots(e.raw);}catch(err){status.textContent=String(err);return;}
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const title=document.createElement('h2');title.textContent=t('Edit regional weather')+' · '+label(e);form.append(title);
  const note=document.createElement('p');note.textContent=t('Dates use zero-based day.month. Temperature uses two numbers in Celsius. Weather weights are not normalized probabilities.');form.append(note);
  const inputs:{slot:WeatherEdit;input:HTMLInputElement}[]=[];
  for(const [i,rows] of slots.entries()){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=t('Period')+' '+(i+1)+' · '+(rows.find(s=>s.key==='between')?.value??'?');details.append(summary);
   for(const slot of rows){const row=document.createElement('label');row.className='v-weather-field';row.textContent=t(slot.key);const input=document.createElement('input');input.value=slot.value;row.append(input);details.append(row);inputs.push({slot,input});}form.append(details);}
  const error=document.createElement('p');error.className='v-transfer-error';
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');apply.disabled=!inputs.length;
  actions.append(cancel,apply);form.append(error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   if(exporting||b.regions[String(e.id)]!==e)throw Error('Stale weather draft');
   const changes=inputs.filter(({slot,input})=>slot.value!==input.value.trim()).map(({slot,input})=>({...slot,value:input.value.trim()}));
   const raw=patchWeather(e.raw,changes);if(raw===e.raw){dialog.close();return;}
   if(edits.commit< Entity|undefined>([{id:e.id,before:e,after:{...e,raw,fields:regionFields(raw)}}],applyRegionReplacement)){dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});installStudioValidation(dialog,t);dialog.showModal();
 }
 function openRegionEditor(e:Entity){
  if(!canEdit||exporting||e.lossy_utf8||b.regions[String(e.id)]!==e)return;
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const title=document.createElement('h2');title.textContent=t('Edit strategic region')+' · '+e.id;
  const info=document.createElement('p');info.textContent=label(e)+' · '+e.members.length+' '+t('Provinces');
  form.append(title,info);
  const inputs=new Map<GameLanguage,HTMLInputElement>();
  const keyOk=regionNameKey(e.id,e.name)&&!Object.values(b.regions).some(r=>r.id!==e.id&&r.name===e.name);
  for(const lang of GAME_LANGUAGES){
   const cat=regionNameCatalogs.get(lang);if(!keyOk||!cat||cat.get(e.id)===null)continue;
   const row=document.createElement('label');row.textContent=LANGUAGE_NAMES[lang];
   const input=document.createElement('input');input.maxLength=320;input.value=e.nameOverrides?.[lang]??'';input.placeholder=cat.get(e.id)??t('Not defined');row.append(input);form.append(row);inputs.set(lang,input);
  }
  if(!inputs.size){const note=document.createElement('p');note.textContent=t('Region localisation unavailable or ambiguous.');form.append(note);}
  const slot=regionNavalTerrain(e.raw);const naval=document.createElement('select');
  const sea=e.members.length>0&&e.members.every(id=>byId.get(id)?.kind!=='land');
  const modifiers=document.createElement('textarea');const modValue=e.fields.find(f=>f.key==='static_modifiers')?.value??'';
  if((sea||slot.value)&&!slot.issue){
   const row=document.createElement('label');row.textContent=t('Naval terrain');
   for(const value of [...new Set([...(sea?['']:[]),...(slot.value?[slot.value]:[]),...navalCatalog])]){const option=document.createElement('option');option.value=value;option.textContent=value||t('Not defined');naval.append(option);}
   naval.value=slot.value??'';row.append(naval);form.append(row);
   if(sea){const modRow=document.createElement('label');modRow.textContent=t('Static modifiers (script block)');modifiers.value=modValue;modifiers.rows=4;modRow.append(modifiers);form.append(modRow);}
  }
  const note=document.createElement('p');note.className='v-state-note';note.textContent=t('Names are plain localisation overrides. Sea regions can add or remove naval terrain and edit modifier blocks. Weather and membership are edited separately.');
  const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');apply.disabled=!inputs.size&&!sea&&!slot.value;
  actions.append(cancel,apply);form.append(note,error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   if(exporting||b.regions[String(e.id)]!==e)throw Error('Stale region draft');
   const changes:NameOverrides={};for(const [lang,input] of inputs)if(input.value!==(e.nameOverrides?.[lang]??''))changes[lang]=input.value.trim();
   const nameOverrides=updateNames(e.nameOverrides??{},changes,regionNameCatalogs,e.id);
   const raw=sea&&!slot.issue&&(naval.value!==(slot.value??'')||modifiers.value!==modValue)?patchSeaFields(e.raw,naval.value||null,navalCatalog,modifiers.value!==modValue?modifiers.value.trim()||'{}':undefined):!sea&&slot.value&&naval.value&&naval.value!==slot.value?patchRegionTerrain(e.raw,e.id,naval.value,navalCatalog):e.raw;
   if(raw===e.raw&&JSON.stringify(nameEntries(nameOverrides))===JSON.stringify(nameEntries(e.nameOverrides))){dialog.close();return;}
   const next:Entity={...e,raw,nameOverrides,fields:raw===e.raw?e.fields:regionFields(raw)};
   if(edits.commit<Entity|undefined>([{id:e.id,before:e,after:next}],applyRegionReplacement)){dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});
  installStudioValidation(dialog,t);dialog.showModal();
 }
 function transportContext():TransportContext{
  return {ids:new Set(byId.keys()),land:new Set(b.provinces.filter(p=>p.kind==='land').map(p=>p.id)),water:new Set(b.provinces.filter(p=>p.kind!=='land').map(p=>p.id)),neighbors:(a,b)=>neighbors.get(a)?.has(b)??false,width:b.width,height:b.height};
 }
 function transportReady(){return canEdit&&!exporting&&!rasterBusy&&!rasterDraft.size&&!newProvince&&!mergedProvince&&!transportParseIssues&&TRANSPORT_PATHS.every(path=>currentTransport.has(path));}
 function applyTransport(entries:readonly EditReplacement<string>[]){
  const ready=prepareReplacements(entries,id=>currentTransport.get(TRANSPORT_PATHS[id-1]),e=>{
   const path=TRANSPORT_PATHS[e.id-1];if(!path||!originalTransport.has(path)||rasterDraft.size||e.after.length>16*1024*1024)throw Error('Invalid transport transaction');return {path,raw:e.after};
  });
  const next=new Map(currentTransport);for(const e of ready)next.set(e.path,e.raw);
  const ids=new Set(byId.keys()),rr=parseRailways(next.get(TRANSPORT_PATHS[0])!,ids),ss=parseSupply(next.get(TRANSPORT_PATHS[1])!,ids),aa=parseAdjacencies(next.get(TRANSPORT_PATHS[2])!,ids);
  if(rr.issues.length||ss.issues.length||aa.issues.length)throw Error('Transport draft contains unsupported records');
  const rules=definitions(next.get(TRANSPORT_PATHS[3])!,TRANSPORT_PATHS[3]);
  for(const e of ready)currentTransport.set(e.path,e.raw);
  rails=rr.records;railByProvince=railIndex(rails);supply=ss.records;supplyByProvince.clear();for(const n of supply){const a=supplyByProvince.get(n.province)??[];a.push(n);supplyByProvince.set(n.province,a);}
  special=aa.records;specialByProvince.clear();for(const a of special)for(const id of new Set([a.from,a.to,...(a.through===null?[]:[a.through])])){const list=specialByProvince.get(id)??[];list.push(a);specialByProvince.set(id,list);}
  catalog.set('Adjacency rules',rules);
  const pairs=new Map<string,[number,number]>();for(const a of special)if(a.type==='impassable'&&a.from!==a.to)pairs.set(keyOf(a.from,a.to),[Math.min(a.from,a.to),Math.max(a.from,a.to)]);
  b.blocked_pairs=[...pairs.values()];blocked.clear();blockedByProvince.clear();for(const [a,c] of b.blocked_pairs){blocked.add(keyOf(a,c));for(const [from,to] of [[a,c],[c,a]]){const list=blockedByProvince.get(from)??[];list.push(to);blockedByProvince.set(from,list);}}
  overlayDirty=true;bordersDirty=true;syncOverlayControls();sourceSummary();renderSources();
 }
 function openTransportEditor(path:TransportPath,p:Province,route?:number[]){
  if(!transportReady()){status.textContent=t('Transport requires all four original source files and unchanged province geometry.');return;}
  const before=currentTransport.get(path)!;const ctx=transportContext(),ruleMode=path===TRANSPORT_PATHS[3],rail=path===TRANSPORT_PATHS[0],node=path===TRANSPORT_PATHS[1];
  const dialog=document.createElement('dialog');dialog.className='v-transfer-dialog v-raster-dialog';
  const form=document.createElement('form');form.className='v-transfer-form';
  const heading=document.createElement('h2');heading.textContent=t(ruleMode?'Edit passage rules':rail?'Edit railways':node?'Edit supply nodes':'Edit special adjacencies');form.append(heading);
  const picker=document.createElement('select'),newOpt=document.createElement('option');newOpt.value='';newOpt.textContent=t('Add record');picker.append(newOpt);
  const records=new Map<string,string>();
  const add=(id:string,caption:string,value:string)=>{records.set(id,value);const o=document.createElement('option');o.value=id;o.textContent=caption;picker.append(o);};
  try{
   if(ruleMode)for(const r of transportRules(before,ctx.ids))add(r.name,r.name,r.raw);
   else if(rail)for(const r of railByProvince.get(p.id)??[])add(String(r.line),'#'+r.line+' · L'+r.level+' · '+r.provinces.join(' → '),[r.level,r.provinces.length,...r.provinces].join(' '));
   else if(node)for(const r of supplyByProvince.get(p.id)??[])add(String(r.line),'#'+r.line+' · '+r.province,[r.level,r.province].join(' '));
   else for(const r of specialByProvince.get(p.id)??[])add(String(r.line),'#'+r.line+' · '+r.from+' ↔ '+r.to,[r.from,r.to,r.type,r.through??-1,...r.coordinates,r.rule,r.comment].join(';'));
  }catch(err){status.textContent=String(err);return;}
  picker.setAttribute('aria-label',t('Transport record'));form.append(picker);referenceSearch(picker,t);
  const input=document.createElement('textarea');input.rows=ruleMode?18:4;input.spellcheck=false;input.setAttribute('aria-label',t('Native record'));
  const note=document.createElement('p');note.className='v-state-note';note.textContent=t(ruleMode?'One adjacency_rule block. Preserve name on edit; triggers and other fields remain script text.':rail?'Railway: level count province IDs. Level 1–5; every consecutive pair must share a passable land edge.':node?'Supply: 1 province ID. One node per land province.':'Adjacency: From;To;Type;Through;start_x;start_y;stop_x;stop_y;rule;Comment. Use -1 for unspecified coordinates.');
  const defaults=ruleMode?'adjacency_rule = {\n name = "NEW_RULE"\n contested = { army = no navy = no submarine = no trade = no }\n enemy = { army = no navy = no submarine = no trade = no }\n friend = { army = yes navy = yes submarine = yes trade = yes }\n neutral = { army = yes navy = yes submarine = yes trade = yes }\n}':rail?['1',String(route?.length??2),...(route??[p.id,''])].join(' '):node?'1 '+p.id:[p.id,'','sea',-1,-1,-1,-1,-1,'',''].join(';');
  const structured=ruleMode?undefined:transportFields(rail?'rail':node?'supply':'adjacency',t);input.hidden=!!structured;
  const remove=document.createElement('input');remove.type='checkbox';const removeLabel=document.createElement('label');removeLabel.append(remove,document.createTextNode(t('Remove record')));
  const error=document.createElement('p');error.className='v-transfer-error';error.setAttribute('role','alert');
  const actions=document.createElement('div');actions.className='v-state-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('Cancel');cancel.addEventListener('click',()=>dialog.close());
  const apply=document.createElement('button');apply.type='submit';apply.className='v-primary';apply.textContent=t('Apply');
  const refresh=()=>{input.value=records.get(picker.value)??defaults;structured?.reset(input.value);structured?.disabled(false);remove.checked=false;remove.disabled=!picker.value;input.disabled=false;error.textContent='';};
  picker.addEventListener('change',refresh);remove.addEventListener('change',()=>{input.disabled=remove.checked;structured?.disabled(remove.checked);});refresh();
  const validate=document.createElement('button');validate.type='button';validate.textContent=t('Validate record');
  function checkedRecord(){const value=remove.checked?null:structured?structured.read():input.value.trim();let next:string;if(ruleMode){next=patchTransportRule(before,picker.value||null,value,ctx.ids);validateRuleRemoval(currentTransport,next,ctx.ids);}else{const line=picker.value?Number(picker.value):null;if(value!==null)validateTransportRow(path,value,ctx,currentTransport,line);next=patchTransportRow(before,path,line,value);}return next;}
  validate.addEventListener('click',()=>{try{checkedRecord();error.textContent=t('Record validation passed');}catch(err){showStudioError(error,err);}});actions.append(cancel,validate,apply);form.append(note);if(structured)form.append(structured.root);form.append(input,removeLabel,error,actions);dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',ev=>{ev.preventDefault();try{
   if(!transportReady()||currentTransport.get(path)!==before)throw Error('Stale transport source');
   const next=checkedRecord();
   if(next===before){dialog.close();return;}
   if(edits.commit([{id:TRANSPORT_PATHS.indexOf(path)+1,before,after:next}],applyTransport)){railSelection=[];dialog.close();refreshAfterTransaction();}
  }catch(err){showStudioError(error,err);}});installStudioValidation(dialog,t);dialog.showModal();
 }
 function transportActions(p:Province){
  if(!canEdit||!TRANSPORT_PATHS.every(path=>currentTransport.has(path)))return;
  if(transportParseIssues){field('Transport editing',t('Unsupported original transport records; editor disabled.'));return;}
  const bar=document.createElement('div');bar.className='v-inspector-edit-actions';
  const action=(key:string,fn:()=>void,disabled=false)=>{const button=document.createElement('button');button.type='button';button.textContent=t(key);button.disabled=disabled||!transportReady();button.addEventListener('click',fn);bar.append(button);};
  if(p.kind==='land'){
   action('Edit railways',()=>openTransportEditor(TRANSPORT_PATHS[0],p));action('Edit supply nodes',()=>openTransportEditor(TRANSPORT_PATHS[1],p));
   action('Start railway route',()=>{railSelection=[p.id];select(p.id);});
   if(railSelection.length){const last=railSelection[railSelection.length-1];action('Append selected province',()=>{railSelection.push(p.id);select(p.id);},railSelection.includes(p.id)||!neighbors.get(last)?.has(p.id)||blocked.has(keyOf(last,p.id))||railSelection.length>=1000);
    action('Apply selected route',()=>openTransportEditor(TRANSPORT_PATHS[0],p,[...railSelection]),railSelection.length<2);
    action('Clear selected route',()=>{railSelection=[];select(p.id);});}
  }
  action('Edit special adjacencies',()=>openTransportEditor(TRANSPORT_PATHS[2],p));action('Edit passage rules',()=>openTransportEditor(TRANSPORT_PATHS[3],p));
  if(railSelection.length){const info=document.createElement('p');info.textContent=t('Selected route')+': '+railSelection.join(' → ');bar.append(info);}
  inspectTarget.append(bar);
 }
 function provinceToolContext(p:Province){
  return provinceToolBlocks({identityChanged:!!newProvince||!!mergedProvince,creationChanged:!!newProvince,originalSource:originalGeometry.has(p.id)&&splitPlans().length<32,pixelsChanged:!newProvince&&rasterDraft.size>0,regionChanged:splitRegionChanged(),transportChanged:transportChanges().length>0,placementChanged:placementChanges().length>0,sessionChanged:hasSessionChanges(),higherId:b.provinces.some(q=>q.id>p.id),mergeNeighbor:[...(neighbors.get(p.id)??[])].some(id=>{const q=byId.get(id);return !!q&&q.kind==='land'&&q.state===p.state&&q.region===p.region;})});
 }
 function inspectorEditAction(e:Entity,p:Province){
  const bar=document.createElement('div');bar.className='v-inspector-action';
  const title=document.createElement('span');title.textContent=label(e)+' · '+t('State ID')+' '+e.id;title.title=title.textContent;
  const button=document.createElement('button');button.id='v-edit-selected-state';button.type='button';button.className='v-primary';button.textContent=t('Edit state');button.addEventListener('click',()=>openStateEditor(e,p));
  const actions=document.createElement('div');actions.className='v-inspector-edit-actions';actions.append(button);const provinceActions=document.createElement('div');provinceActions.className='v-inspector-edit-actions studio-map-action-grid';
  const territory=document.createElement('button');territory.type='button';territory.textContent=t(territorySelection.has(e.id)?'Remove from territory selection':'Add to territory selection')+' ('+territorySelection.size+')';territory.disabled=e.lossy_utf8||exporting;territory.addEventListener('click',()=>{const next=new Set(territorySelection);if(next.has(e.id))next.delete(e.id);else next.add(e.id);setTerritorySelected([...next]);});actions.append(territory);
  if(p.kind==='land'&&p.state===e.id){const facility=document.createElement('button');facility.type='button';facility.textContent=t('Edit province facilities');facility.addEventListener('click',()=>openStateEditor(e,p,'province'));provinceActions.append(facility);const vp=document.createElement('button');vp.type='button';vp.textContent=t('Edit victory points');vp.addEventListener('click',()=>openStateEditor(e,p,'vp'));provinceActions.append(vp);const transfer=document.createElement('button');transfer.type='button';transfer.textContent=t('Transfer province');transfer.disabled=e.members.length<=1;transfer.addEventListener('click',()=>openTransfer(e,p));provinceActions.append(transfer);const create=document.createElement('button');create.type='button';create.textContent=t('Create state');create.disabled=e.members.length<=1;create.addEventListener('click',()=>openCreateState(e,p));actions.append(create);const merge=document.createElement('button');merge.type='button';merge.textContent=t('Merge and remove state');merge.disabled=Object.values(b.states).some(s=>s.id>e.id);merge.addEventListener('click',()=>openMerge(e));actions.append(merge);const def=document.createElement('button');def.type='button';def.textContent=t('Edit province definition');def.addEventListener('click',()=>openProvinceDefinition(p));provinceActions.append(def);const pixels=document.createElement('button');pixels.type='button';pixels.textContent=t('Edit province pixels');pixels.dataset.provinceTool='pixels';pixels.addEventListener('click',()=>void openRasterEditor(p));provinceActions.append(pixels);const newProvince=document.createElement('button');newProvince.type='button';newProvince.textContent=t('Create province');newProvince.dataset.provinceTool='create';newProvince.addEventListener('click',()=>void openNewProvince(p));provinceActions.append(newProvince);const mergeProvince=document.createElement('button');mergeProvince.type='button';mergeProvince.textContent=t('Merge and remove province');mergeProvince.dataset.provinceTool='merge';mergeProvince.addEventListener('click',()=>void openProvinceMerge(p));provinceActions.append(mergeProvince);}
  bar.append(title,actions);inspectTarget.append(bar);if(provinceActions.childElementCount){const section=document.createElement('section');section.className='studio-map-action-section';const blocks=provinceToolContext(p);const reasons=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('Unavailable tools');reasons.className='studio-tool-reasons';reasons.append(summary);for(const button of provinceActions.querySelectorAll('button')){const reason=button.dataset.provinceTool==='pixels'?blocks.pixels:button.dataset.provinceTool==='create'?blocks.create:button.dataset.provinceTool==='merge'?blocks.merge:null;if(reason){button.disabled=true;button.title=t(reason);const row=document.createElement('p');row.textContent=button.textContent+' — '+t(reason);reasons.append(row);}}section.append(provinceActions);if(reasons.childElementCount>1)section.append(reasons);mapInspector.target('province').append(section);}
 }
 function quarantineSession(){
  edits.invalidate();canEdit=false;projectSave.disabled=true;projectOpen.disabled=true;refreshEditButtons();mapTools.finish();
  status.textContent=t('Session recovery failed; reopen the editor before editing');
 }
 function replayJournal(direction:'undo'|'redo'){
  if(!canEdit||exporting||envBusy||rasterBusy)return;
  let before:string|undefined;
  try{before=JSON.stringify(projectPayload());if(edits[direction]())refreshAfterTransaction(true);}
  catch(err){
   try{if(before!==undefined)verifyCheckpointRoundTrip(before,JSON.stringify(projectPayload()));}catch{edits.invalidate();}
   if(edits.isInvalid)quarantineSession();else status.textContent=String(err);
  }
 }
 undoBtn.addEventListener('click',()=>replayJournal('undo'));
 redoBtn.addEventListener('click',()=>replayJournal('redo'));
 exportBtn.addEventListener('click',()=>{
  if(!canEdit||edits.isInvalid||exporting)return;const lines:string[]=[];if(advisorCategoryDraft){const p=planAdvisorCategory(advisorTagSources,advisorCategoryDraft);lines.push('Advisor category · '+p.path+'\n--- Original ---\n'+p.original+'\n--- Modified ---\n'+p.modified);}
  for(const d of countryDraftsList())lines.push('New country: '+d.plan.request.tag+' · '+d.plan.request.name+' · '+d.plan.request.capital+' · '+d.states.length+' states · '+Object.keys(d.plan.texts).filter(p=>!creationStateEdits(d.plan.request).some(s=>s.stateSource===p)).join(', ')+' · six TGA flags');
  for(const d of countryReferenceDrafts)for(const c of d.changes)lines.push(d.path+' · '+c.kind+' · '+(isOob(c.kind)?'→ ':c.enabled?'+ ':'− ')+c.key);
  for(const d of countryPoliticsDrafts)for(const c of d.changes)lines.push(d.path+' · '+d.tag+' · '+(c.date??t('Undated initial history'))+' · '+c.field+' → '+c.value);
  for(const d of countryFlagDrafts)lines.push('gfx/flags/'+d.stem+'.tga · 82×52 / 41×26 / 10×7');
  for(const d of countryCultureDrafts)for(const c of d.changes)lines.push(d.path+' · '+d.tag+' · '+c.field+' → '+c.value);
  for(const n of countryNameEdits)lines.push(n.path+' · '+n.key+' · '+n.original+' → '+n.value);
  if(countryColorDraft){lines.push(COLOR_PATH);for(const e of countryColorDraft.edits)lines.push('  '+e.tag+' · '+e.field+': '+countryColor(countryColorDraft.original,e.tag,e.field)+' → '+e.value);}
  for(const c of countryChanges())lines.push(c.path+' · '+c.tag+' · '+t('Capital state ID')+' → '+c.state+'\n--- Original ---\n'+c.original+'\n--- Modified ---\n'+c.modified);
  for(const c of placementChanges())lines.push(c.path+' · '+t('Map placement draft'));
  for(const c of environmentEdits())lines.push('map/'+c.layer+'.bmp · '+t('Changed pixels')+': '+c.pixels.length);
  for(const c of transportChanges())lines.push(c.path+'\n--- Original ---\n'+c.original+'\n--- Modified ---\n'+c.modified);
  for(const c of regionChanges()){lines.push(c.source+(c.deleted?' · '+t('Removed region'):c.new_file?' · '+t('New region'):''));if(c.modified!==c.original)lines.push('--- Original ---\n'+c.original+'\n--- Modified ---\n'+c.modified);for(const n of c.names)lines.push('  '+LANGUAGE_NAMES[n.language]+': '+(regionNameCatalogs.get(n.language)?.get(c.region_id)??t('Not defined'))+' → '+n.value);}
  if(mergedProvince)lines.push('map/definition.csv · '+t('Merge and remove province')+' '+mergedProvince.plan.source+' → '+mergedProvince.plan.target+'\n'+mergedProvince.afterRegion.source);
  for(const created of splitSessions())lines.push('map/definition.csv · '+t('Created province')+' '+created.plan.id+' · '+created.plan.rgb+'\n'+created.afterRegion.source);
  if(rasterDraft.size)lines.push('map/provinces.bmp · '+t('Changed pixels')+': '+rasterDraft.size+'\n'+t('Atlas geometry reflects the current raster draft; external references require review.'));
  for(const c of changedDefinitions(originalDefinitions,currentDefinitions))lines.push('map/definition.csv · '+t('Province '+c.id)+'\n  '+t('Terrain')+': '+c.original.terrain+' → '+c.modified.terrain+'\n  '+t('Continent ID')+': '+c.original.continent+' → '+c.modified.continent);
  for(const e of deletedStates())lines.push(t('Removed state file')+': '+e.source+'\n'+t('Complete state folder replacement')+'\n--- Original ---\n'+e.raw);
  for(const e of changedStates()){
   const before=originalStates.get(e.id);
   lines.push(e.source);
   if(!before){lines.push('  '+t('New state file')+'\n'+e.raw);for(const {language:lang,value} of nameEntries(e.nameOverrides))lines.push('  '+LANGUAGE_NAMES[lang]+': '+value);for(const [id,names] of Object.entries(e.vpNameOverrides??{}))for(const {language:lang,value} of nameEntries(names))lines.push('  '+t('Province '+id)+' · '+LANGUAGE_NAMES[lang]+': '+value);continue;}
   const removed=before.members.filter(id=>!e.members.includes(id)),added=e.members.filter(id=>!before.members.includes(id));if(removed.length)lines.push('  '+t('Removed provinces')+': '+removed.join(', '));if(added.length)lines.push('  '+t('Added provinces')+': '+added.join(', '));
   for(const {language:lang,value} of nameEntries(e.nameOverrides))lines.push('  '+LANGUAGE_NAMES[lang]+': '+(stateNameCatalogs.get(lang)?.get(e.id)??t('Not defined'))+' → '+value);
   const old=new Map(baseSlots(before.raw,e.id).map(s=>[s.key,s]));
    for(const slot of baseSlots(e.raw,e.id)){const prev=old.get(slot.key);if(prev&&!prev.issue&&!slot.issue&&prev.value!==slot.value)lines.push('  '+t(slot.key==='manpower'?'Manpower':'Local supplies')+': '+(prev.value??t('Not defined'))+' → '+(slot.value??t('Not defined')));}
    try{
     const defs=resourceDefinitions(),oldResources=new Map(resourceSlots(before.raw,e.id,defs).map(s=>[s.key,s]));
     for(const slot of resourceSlots(e.raw,e.id,defs)){const prev=oldResources.get(slot.key);if(prev&&!prev.issue&&!slot.issue&&prev.value!==slot.value)lines.push('  '+t('Resource: '+slot.key)+': '+(prev.value??t('Not defined'))+' → '+(slot.value??t('Not defined')));}
    }catch{/* full raw source comparison remains available for unsupported blocks */}
    try{
     const defs=buildingDefinitions(),oldBuildings=new Map(stateBuildingSlots(before.raw,e.id,defs).map(s=>[s.key,s]));
     for(const slot of stateBuildingSlots(e.raw,e.id,defs)){const prev=oldBuildings.get(slot.key);if(prev&&!prev.issue&&!slot.issue&&prev.value!==slot.value)lines.push('  '+t('State: '+displayKey(slot.key))+': '+(prev.value??t('Not defined'))+' → '+(slot.value??t('Not defined')));}
    }catch{/* full raw source remains visible */}
    try{const oldProps=new Map(propertySlots(before.raw,e.id).map(s=>[s.key,s]));for(const slot of propertySlots(e.raw,e.id)){const prev=oldProps.get(slot.key);if(prev&&!prev.issue&&!slot.issue&&prev.value!==slot.value)lines.push('  '+t(slot.key==='state_category'?'Category':slot.key==='impassable'?'Impassable':'Building cap factor')+': '+(prev.value??t('Not defined'))+' → '+(slot.value??t('Not defined')));}}catch{/* full raw source remains visible */}
    try{const oldPolitics=new Map(politicalSlots(before.raw,e.id).map(s=>[s.key,s]));for(const slot of politicalSlots(e.raw,e.id)){const prev=oldPolitics.get(slot.key);if(prev&&!prev.issue&&!slot.issue&&prev.values.join(',')!==slot.values.join(','))lines.push('  '+t(({owner:'Owner',controller:'Controller',add_core_of:'Cores',add_claim_by:'Claims'} as const)[slot.key])+': '+(prev.values.join(', ')||t('Not defined'))+' → '+(slot.values.join(', ')||t('Not defined')));}}catch{/* full raw source remains visible */}
    try{const oldDates=new Map(historySlots(before.raw,e.id).map(s=>[s.date,s.value])),newDates=new Map(historySlots(e.raw,e.id).map(s=>[s.date,s.value]));for(const date of new Set([...oldDates.keys(),...newDates.keys()]))if(oldDates.get(date)!==newDates.get(date))lines.push('  '+t('History')+' '+date+': '+(!oldDates.has(date)?t('Added'):!newDates.has(date)?t('Removed'):t('Modified')));}catch{/* full source comparison remains visible */}
    const oldVp=stateData(before).vp,newVp=stateData(e).vp;
    for(const id of new Set([...oldVp.keys(),...newVp.keys()]))if(oldVp.get(id)!==newVp.get(id))lines.push('  '+t('Victory points')+' · '+t('Province '+id)+': '+(oldVp.get(id)??t('Not defined'))+' → '+(newVp.get(id)??t('Not defined')));
    for(const [id,names] of Object.entries(e.vpNameOverrides??{}))for(const {language:lang,value} of nameEntries(names))lines.push('  '+t('Province '+id)+' · '+LANGUAGE_NAMES[lang]+': '+(vpNameCatalogs.get(lang)?.get(Number(id))??t('Not defined'))+' → '+value);
    const oldFacilities=stateData(before).provinceBuildings,newFacilities=stateData(e).provinceBuildings;
    for(const pid of new Set([...oldFacilities.keys(),...newFacilities.keys()])){
     const old=oldFacilities.get(pid),next=newFacilities.get(pid);
     for(const key of new Set([...(old?.keys()??[]),...(next?.keys()??[])])){
      const a=old?.get(key),z=next?.get(key);if(a===z)continue;
      const value=(n:number|null|undefined)=>n===undefined?t('Not defined'):n===null?t('Unresolved / unsupported'):String(n);
      lines.push('  '+t('Province '+pid)+' · '+t(displayKey(key))+': '+value(a)+' → '+value(z));
     }
    }
    if(before.raw!==e.raw)lines.push('  '+t('Full source comparison')+'\n--- Original ---\n'+before.raw+'\n--- Modified ---\n'+e.raw);
  }
  exportReviewRaw=JSON.stringify(projectPayload());exportSummary.replaceChildren();
  for(const row of checkpointSummary(exportReviewRaw).filter(r=>r.count)){const tile=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=t(row.domain);dd.textContent=String(row.count);tile.append(dt,dd);exportSummary.append(tile);}
  exportPreview.textContent=lines.join('\n');exportDetails.open=false;exportStatus.textContent=t('Ready for export validation');exportStatus.dataset.state='idle';exportResult.hidden=true;lastExportId=undefined;exportConfirm.disabled=false;exportDialog.showModal();
 });
 exportClose.addEventListener('click',()=>{if(!exporting)exportDialog.close();});
 exportDialog.addEventListener('cancel',ev=>{if(exporting)ev.preventDefault();});
 function projectPayload(){const changes=[...changedStates().map(e=>({source:e.source,original:originalStates.get(e.id)?.raw??'',new_file:!originalStates.has(e.id),deleted:false,modified:e.raw,state_id:e.id,names:[...nameEntries(e.nameOverrides),...Object.entries(e.vpNameOverrides??{}).flatMap(([id,names])=>nameEntries(names).map(n=>({...n,province_id:Number(id)})))]})),...deletedStates().map(e=>({source:e.source,original:e.raw,new_file:false,deleted:true,modified:'',state_id:e.id,names:[]}))];return {...(sharedScriptEdits.length?{sharedScriptEdits}:{}),...(gfxEdits.length?{gfxEdits}:{}),...(contentEdits.length?{contentEdits}:{}),changes,definitionChanges:changedDefinitions(originalDefinitions,currentDefinitions),pixelChanges:!newProvince&&!mergedProvince&&rasterGrid?rasterChanges(rasterGrid,rasterDraft):[],newProvince:splitPayload(splitPlans()),mergedProvince:mergedProvince?.plan??null,regionChanges:regionChanges(),transportChanges:transportChanges(),environmentChanges:environmentEdits(),placementChanges:placementChanges(),countryChanges:countryChanges(),countryColor:countryColorDraft??null,countryNames:countryNameEdits,countryCultures:countryCultureDrafts,countryFlags:countryFlagDrafts,countryPolitics:countryPoliticsDrafts,countryReferences:countryReferenceDrafts,newCountry:countryDraftsList().map(d=>d.plan),ideologyDrafts,ideologyColorEdits,ideologyLocEdits,ideologyTypeExtensions,ideologyRuleEdits,ideologyModifierEdits,ideologyIcons,ideologyAttributeEdits,ideologyFactionNames,characterDrafts,countryTraitDrafts,unitTraitDrafts,originalCharacterDrafts,advisorCategory:advisorCategoryDraft?{draft:advisorCategoryDraft,original:advisorTagSources.find(s=>s.path===advisorCategoryDraft!.path)?.raw}:null};}
 exportConfirm.addEventListener('click',async()=>{
  if(!canEdit||edits.isInvalid||exporting)return;exporting=true;exportConfirm.disabled=exportClose.disabled=true;exportStatus.textContent=t('Writing and verifying package…');exportStatus.dataset.state='busy';
  try{
   const raw=JSON.stringify(projectPayload());if(raw!==exportReviewRaw)throw Error('Draft changed after preview; close and review again');
   validateRuntimeInitialAssignments(characterDrafts,countryReferenceDrafts);
   const path=await invoke<string>('export_state_changes',JSON.parse(raw));
   lastExportId=path.split(/[\\/]/).filter(Boolean).slice(-1)[0];exportResult.hidden=!lastExportId;
   exportStatus.textContent=t('Mod package created and verified');exportStatus.dataset.state='ready';
  }catch(err){exportStatus.textContent=t('Export failed');exportStatus.dataset.state='warning';exportPreview.textContent=String(err)+'\n\n'+exportPreview.textContent;exportDetails.open=true;exportConfirm.disabled=false;}
  finally{exporting=false;exportClose.disabled=false;}
 });
 window.addEventListener('beforeunload',ev=>{if(hasSessionChanges()){ev.preventDefault();ev.returnValue='';}});
 refreshEditButtons();
 type Metric={kind:MetricKind;key:string;label:string};
 const metrics:Metric[]=[{kind:'general',key:'manpower',label:'Manpower'},{kind:'general',key:'local_supplies',label:'Local supplies'},{kind:'general',key:'buildings_max_level_factor',label:'Building cap factor'},{kind:'vp',key:'',label:'Victory points (province)'}];
 const metricNames:Record<string,string>={industrial_complex:'Civilian factory',arms_factory:'Military factory',dockyard:'Dockyard',infrastructure:'Infrastructure',air_base:'Air base',naval_base:'Naval base',bunker:'Land fort',coastal_bunker:'Coastal fort'};
 const displayKey=(k:string)=>Object.prototype.hasOwnProperty.call(metricNames,k)?metricNames[k]:k.replace(/_/g,' ');
 for(const kind of ['resources','buildings','provinceBuildings'] as const){
  const keys=new Set<string>();for(const d of data.values()){const sets=kind==='provinceBuildings'?[...d.provinceBuildings.values()]:[d[kind]];for(const m of sets)for(const k of m.keys())keys.add(k);}
  for(const key of [...keys].sort())metrics.push({kind,key,label:(kind==='resources'?'Resource: ':kind==='buildings'?'State: ':'Province: ')+displayKey(key)});
 }
 const metricEl=el<HTMLSelectElement>('v-metric'),legend=el('v-metric-legend');
 function addMetricOption(m:Metric,i:number){const o=document.createElement('option');o.value=String(i);o.textContent=t(m.label);metricEl.append(o);}
 metrics.forEach(addMetricOption);
 function ensureResourceMetrics(){for(const key of resourceKeys(resourceDefinitions())){if(metrics.some(m=>m.kind==='resources'&&m.key===key))continue;const m:Metric={kind:'resources',key,label:'Resource: '+key};metrics.push(m);addMetricOption(m,metrics.length-1);}}
 function ensureBuildingMetrics(){for(const [kind,defs] of [['buildings',stateBuildingCatalog(buildingDefinitions())],['provinceBuildings',provinceBuildingCatalog(buildingDefinitions())]] as const){for(const {key} of defs){if(metrics.some(m=>m.kind===kind&&m.key===key))continue;const m:Metric={kind,key,label:(kind==='buildings'?'State: ':'Province: ')+displayKey(key)};metrics.push(m);addMetricOption(m,metrics.length-1);}}}
 let metric=metrics[0],metricDistribution=distribution([]);
 const metricByState=()=>metric.kind!=='vp'&&metric.kind!=='provinceBuildings';
 const stateMode=()=>mode==='state'||(mode==='metric'&&metricByState());
 function value(p:Province){return metricValue(p.state===null?undefined:data.get(p.state),metric.kind,metric.key,p.id);}
 function updateLegend(){
  metricEl.hidden=mode!=='metric';legend.hidden=false;
  if(mode==='elevation'){legend.replaceChildren();const title=document.createElement('strong');title.textContent=t('Elevation (province mean)');legend.append(title);let low=0;for(const bin of ELEVATION_BINS){const row=document.createElement('div'),i=document.createElement('i');i.style.background=bin.color;row.append(i,document.createTextNode((low?' > '+low:'0')+' – '+bin.max));legend.append(row);low=bin.max;}const note=document.createElement('small');note.textContent=t('Mean raw heightmap byte, 0–255; not meters.');legend.append(note);return;}
  if(mode!=='metric'){
   legend.replaceChildren();const title=document.createElement('strong');title.textContent=modeEl.selectedOptions[0]?.textContent??t('Map mode');legend.append(title);
   const entries:{key:string;color:string}[]=[];
   if(mode==='terrain'||mode==='continent'||mode==='coastal'||mode==='impassable'){
    for(const p of b.provinces){if(p.kind!=='land')continue;const key=mode==='terrain'?t(p.terrain):mode==='continent'?(continentLabels.get(p.continent)??t('Continent ID')+' '+p.continent):mode==='coastal'?t(p.coastal==='true'||p.coastal==='yes'?'Coastal':'Inland'):t(state(p)?.impassable==='yes'?'Impassable':'Passable');entries.push({key,color:fill(p)});}
   }else if(mode==='province'){entries.push({key:t('Land'),color:'#f0eee8'});}
   if(mode!=='region'){if(b.provinces.some(p=>p.kind==='sea'))entries.push({key:t('sea'),color:'#c4dce8'});if(b.provinces.some(p=>p.kind==='lake'))entries.push({key:t('lake'),color:'#b0cedd'});}
   const result=boundedLegend(entries);
   for(const entry of result.rows){const row=document.createElement('div'),box=document.createElement('i');box.style.background=entry.color;row.append(box,document.createTextNode(entry.key));legend.append(row);}
   if(result.omitted){const note=document.createElement('small');note.textContent='+'+result.omitted+' '+t('Additional legend categories');legend.append(note);}
   if(mode==='state'||mode==='region'||mode==='owner'){const note=document.createElement('small');note.textContent=t(mode==='owner'?'Colors by declared base owner':'Colors distinguish map groups');legend.append(note);}
   return;
  }
  const values=metricByState()?[...data.values()].map(d=>metricValue(d,metric.kind,metric.key,0)):b.provinces.filter(p=>p.kind==='land').map(value);
  metricDistribution=distribution(values);
  legend.replaceChildren();
  const heading=document.createElement('strong');heading.textContent=t(metric.label)+(language==='ko'?' · 기본 정의':' · base definitions');legend.append(heading);
  const unit=language==='ko'?(metricByState()?'주':'육지 프로빈스'):(metricByState()?'states':'land provinces');
  const summary=document.createElement('small');summary.textContent=(language==='ko'?'중앙 집중형 분위수 · ':'Central-heavy quantiles · ')+metricDistribution.total.toLocaleString()+' '+unit;legend.append(summary);
  function swatch(color:string,label:string,count:number){if(!count)return;const row=document.createElement('div'),box=document.createElement('i'),n=document.createElement('small');box.style.background=color;n.className='v-bin-count';n.textContent=count.toLocaleString()+' · '+(100*count/metricDistribution.total).toFixed(1)+'%';row.append(box,document.createTextNode(t(label)),n);legend.append(row);}
  const fmt=(v:number)=>v.toLocaleString('en-US',{maximumSignificantDigits:15});
  swatch(MISSING_COLOR,'Not specified',metricDistribution.missing);swatch(UNRESOLVED_COLOR,'Unresolved',metricDistribution.unresolved);swatch(ZERO_COLOR,'Explicit 0',metricDistribution.zero);
  for(const bin of metricDistribution.bins)swatch(bin.color,bin.min===bin.max?fmt(bin.min):fmt(bin.min)+' – '+fmt(bin.max),bin.count);
  const note=document.createElement('small');note.textContent=t('Positive-value targets: 10/20/40/20/10% (five classes); ties stay together. Shown percentages are actual shares of all entities. Dated/conditional effects not applied.');legend.append(note);
 }
 function group(p:Province):string{
  if(mode==='region')return 'region:'+p.region;
  if(p.kind!=='land')return 'province:'+p.id;
  if(stateMode()&&p.state!==null)return 'state:'+p.state;
  if(mode==='owner'&&owner(p))return 'owner:'+owner(p);
  return 'province:'+p.id;
 }
 function fill(p:Province):string{
  if(mode==='elevation')return elevationColor(heightByProvince.get(p.id)?.mean);
  if(mode==='region')return regionColors.get(p.region)||palette(group(p));
  if(p.kind==='sea')return '#c4dce8';
  if(p.kind==='lake')return '#b0cedd';
  if(mode==='metric')return distributionColor(value(p),metricDistribution);
  if(mode==='state')return p.state!==null?stateColors.get(p.state)||palette(group(p)):palette(group(p));
  if(mode==='owner'){const o=owner(p),c=o?b.country_colors[o]:null;return validColor(c)?c:o?palette('owner:'+o):'#737b82';}
  if(mode==='terrain')return terrainColors[p.terrain]||palette(p.terrain);
  if(mode==='continent')return palette('continent:'+p.continent);
  if(mode==='coastal')return p.coastal==='true'||p.coastal==='yes'?'#78b5c3':'#bac7ae';
  if(mode==='impassable')return state(p)?.impassable==='yes'?'#bc5252':'#b9c5b2';
  return '#f0eee8';
 }
 function rebuildFills(){
  if(fillMode===mode)return;
  const batches=batchFillPaths(b.provinces.map(p=>({path:p.path,bounds:provinceBounds.get(p.id)!,color:fill(p)})));
  const frag=document.createDocumentFragment();
  fillBatches=batches.map(batch=>{const node=document.createElementNS(NS,'path');node.setAttribute('d',batch.path);node.setAttribute('fill',batch.color);node.setAttribute('fill-rule','evenodd');frag.append(node);return {node,box:batch.bounds};});
  fills.replaceChildren(frag);fillMode=mode;lastBox='';
  perf.title=perf.textContent+' | '+fillBatches.length.toLocaleString()+' fill batches (original provinces '+b.provinces.length.toLocaleString()+')';
 }
 function pickSvg(x:number,y:number):number|null{
  for(const p of b.provinces){const q=provinceBounds.get(p.id)!;if(x<q[0]||x>=q[2]||y<q[1]||y>=q[3])continue;if(containsExactPath(p.path,x,y))return p.id;}
  return null;
 }
 const neighbors=new Map<number,Set<number>>();
 const keyOf=(a:number,c:number)=>Math.min(a,c)+':'+Math.max(a,c);
 const blocked=new Set((b.blocked_pairs||[]).map(p=>keyOf(p[0],p[1])));
 const blockedByProvince=new Map<number,number[]>();
 for(const [a,c] of b.blocked_pairs||[]){for(const [from,to] of [[a,c],[c,a]]){const list=blockedByProvince.get(from)||[];list.push(to);blockedByProvince.set(from,list);}}
 const drawnBlocked=new Set<string>();
 type Tile={box:Box;node:SVGGElement;parts:Map<number,string[]>;packed:Map<number,string>;paths:Map<Layer,SVGPathElement>;mask:number;visible:boolean};
 const tiles=new Map<string,Tile>();
 function borders(){
  const blockedPaths:string[]=[];
  for(const e of b.boundaries){
   const a=byId.get(e.a),c=byId.get(e.b)!;
   let mask=0;for(const name of classifyBorder(a,c,b.states))mask|=bit(name);
   if(blocked.has(keyOf(e.a,e.b))){mask|=bit('blocked');drawnBlocked.add(keyOf(e.a,e.b));blockedPaths.push(stitchSegments(e.path));}
   if(a){for(const [from,to] of [[a.id,c.id],[c.id,a.id]]){let ns=neighbors.get(from);if(!ns){ns=new Set();neighbors.set(from,ns);}ns.add(to);}}
   if(!mask)continue;
   splitSegments(e.path,(key,path)=>{
    let tile=tiles.get(key);if(!tile){const node=document.createElementNS(NS,'g');node.style.display='none';tile={box:tileBounds(key),node,parts:new Map(),packed:new Map(),paths:new Map(),mask:-1,visible:false};tiles.set(key,tile);lines.append(node);}
    let part=tile.parts.get(mask);if(!part){part=[];tile.parts.set(mask,part);}part.push(path);
   });
  }
  for(const tile of tiles.values()){for(const [flags,parts] of tile.parts)tile.packed.set(flags,parts.join(''));tile.parts.clear();}
  blockedLine.setAttribute('d',blockedPaths.join(''));lines.append(blockedLine);
 }
 let enabled=0,lastBox='',lastMask=-1,frame=0;
 let rect=viewport.getBoundingClientRect();
 let commitCount=0,lastSvgView='',lastPatternScale=0;
 function enabledMask(){
  let mask=0;for(const name of ORDER)if(el<HTMLInputElement>('v-'+name).checked)mask|=bit(name);
  if(adaptive.checked&&b.width/view[2]<2.5)mask&=~(bit('province')|bit('water'));
  return mask;
 }
 function refreshTile(t:Tile,mask:number){
  if(t.mask===mask)return;
  const parts=new Map<Layer,string[]>();
  for(const [flags,path] of t.packed){const name=activeLayer(flags,mask);if(name&&name!=='blocked'){let list=parts.get(name);if(!list){list=[];parts.set(name,list);}list.push(path);}}
  for(const name of ORDER){
   let p=t.paths.get(name);const data=parts.get(name);
   if(!data){if(p)p.style.display='none';continue;}
   if(!p){p=line(layerStyles[name],strokeWidths[name]);p.dataset.layer=name;t.paths.set(name,p);t.node.append(p);}
   p.setAttribute('d',data.join(''));p.style.display='';
  }
  // Fixed paint order even when toggles create a previously absent color.
  for(const name of ORDER){const p=t.paths.get(name);if(p)t.node.append(p);}
  t.mask=mask;
 }
 function render(){
  renderOverlay();
  if(useGpu&&gpu){
   const now=performance.now(),interval=lastGpuFrame?now-lastGpuFrame:0;lastGpuFrame=now;
   try{const ms=gpu.draw(view,rect.width,rect.height,enabledMask());perf.textContent='WebGL 2 · CPU '+ms.toFixed(1)+' ms'+(interval>0&&interval<250?' · Δ '+interval.toFixed(1)+' ms':'');perf.title=gpu.rendererInfo+' | '+gpu.submittedRects.toLocaleString()+' rectangles / '+gpu.submittedEdges.toLocaleString()+' edges submitted; frame interval, not GPU time';}
   catch(e){fallback('WebGL render failed: '+String(e));return;}
   el('v-zoom').textContent=Math.round(100*b.width/view[2])+'%';return;
  }
  rebuildFills();
  const viewKey=view.join(' ');if(viewKey!==lastSvgView){svg.setAttribute('viewBox',viewKey);lastSvgView=viewKey;svg.dataset.cameraCommits=String(++commitCount);}
  el('v-zoom').textContent=Math.round(100*b.width/view[2])+'%';
  const scale=projection(view,rect.width,rect.height).scale;
  if(scale>0&&scale!==lastPatternScale){lastPatternScale=scale;const gap=18/scale;pattern.setAttribute('width',String(gap));pattern.setAttribute('height',String(gap));stripe.setAttribute('width',String(3/scale));stripe.setAttribute('height',String(gap));}
  hatch.style.display=el<HTMLInputElement>('v-impassable').checked?'':'none';
  blockedLine.style.display=el<HTMLInputElement>('v-blocked').checked?'':'none';
  const box=paddedTiles(visibleBox(view,rect.width,rect.height)),k=box.join(',');
  enabled=enabledMask();
  if(k!==lastBox){
   for(const batch of fillBatches){const show=intersects(batch.box,box),p=batch.node;if(p.style.display!==(show?'':'none'))p.style.display=show?'':'none';}
  }
  if(k!==lastBox||enabled!==lastMask){
   for(const t of tiles.values()){
    const show=intersects(t.box,box);
    if(show)refreshTile(t,enabled);
    if(show!==t.visible){t.node.style.display=show?'':'none';t.visible=show;}
   }
  }
  lastBox=k;lastMask=enabled;
 }
 // No gesture-end redraw, transform snapshot, or hidden border pass.
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});}
 function update(){schedule();}
 function fit(){clearHover();view=[0,0,b.width,b.height];update();}
 function visibility(){fills.setAttribute('shape-rendering',crisp.checked?'crispEdges':'auto');update();}
 function moving(){lastCameraMove=performance.now();clearHover();schedule();}
 new ResizeObserver(()=>{rect=viewport.getBoundingClientRect();update();}).observe(viewport);
 function field(name:string,value:unknown){const row=document.createElement('div');row.className='v-field';const key=document.createElement('span'),v=document.createElement('span');key.textContent=t(name);v.textContent=value===null||value===undefined?t('Not defined'):['Type','Terrain','Coastal (raw)','Impassable','Color'].includes(name)||['Not loaded','Not specified','Unresolved','Unresolved / unsupported','None'].includes(String(value))?t(String(value)):String(value);row.append(key,v);inspectTarget.append(row);}
 function heading(s:string){const h=document.createElement('h2');h.textContent=t(s);inspectTarget.append(h);}
 function entityDetail(title:string,e:Entity){
  heading(title);field('ID',e.id);field('Display name',label(e));field('Members',e.members.length);const panel=inspectTarget,sourceDetails=document.createElement('details'),sourceHeading=document.createElement('summary');sourceHeading.textContent=t('Source details');sourceDetails.append(sourceHeading);panel.append(sourceDetails);inspectTarget=sourceDetails;field('Source label',sourceLabel(e.source,e.name));field('Name key',e.name);field('Source',e.source);inspectTarget=panel;
  if(title==='State'){field('Base owner (raw)',e.base_owner);field('Manpower',e.manpower);field('Category',e.category);field('Local supplies',e.local_supplies);field('Impassable',e.impassable);}
  function typedSection(label:string,values:Values){
   if(!values.size)return;
   fieldsSection(label,[...values].map(([key,v])=>({key:t(displayKey(key)),value:v===null?t('Unresolved / unsupported'):v.toLocaleString('en-US',{maximumFractionDigits:10})})));
  }
  if(title==='State'){
   const d=data.get(e.id)!;
   typedSection('Resources · base quantities',d.resources);
   typedSection('State facilities · base levels',d.buildings);
   field('Factories C / M / D (base)',factoryCounts(d).text);
   if(capitalLoaded){const refs=capitals.filter(c=>c.state===e.id);field('Declared capital of',refs.map(c=>countryLabels.get(c.tag)||c.tag).join(', ')||'Not specified');}
   if(placementLoaded){const rows=placementsByState.get(e.id)||[],counts=new Map<string,number>();for(const p of rows)counts.set(p.kind,(counts.get(p.kind)||0)+1);field('Model placement rows (not built levels)',rows.length);fieldsSection('Placement slots by type',[...counts].map(([key,v])=>({key,value:String(v)})));if(rows.length)fieldsSection('Raw placement coordinates (first 40 of '+rows.length+')',rows.slice(0,40).map(p=>({key:p.kind+' · line '+p.line,value:[p.x,p.y,p.z,p.rotation,p.reference].join('; ')})));}
   field('Direct cores',d.cores.join(', ')||'Not specified');field('Direct claims',d.claims.join(', ')||'Not specified');field('Direct controller',d.controllers.join(', ')||'Not specified');
   field('Dated / conditional history blocks',d.unresolvedHistory);
   if(d.provinceBuildings.size||d.vp.size){
    const section=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('Province facilities & victory points');section.append(summary);
    const ids=[...new Set([...d.provinceBuildings.keys(),...d.vp.keys()])].sort((a,b)=>a-b);
    for(const id of ids){const row=document.createElement('div');row.className='v-attribute-link';const btn=document.createElement('button');btn.type='button';btn.textContent=t('Province '+id);btn.addEventListener('click',()=>{const p=byId.get(id);if(p){modeEl.value='province';changeMode();select(id);focus([p]);}});row.append(btn);
     const values=[...(d.provinceBuildings.get(id)||new Map<string,number|null>())].map(([k,v])=>displayKey(k)+': '+(v===null?'unresolved':v));
     if(d.vp.has(id))values.unshift('VP: '+(d.vp.get(id)??'unresolved'));const txt=document.createElement('small');txt.textContent=values.join(' · ');row.append(txt);section.append(row);}
    inspectTarget.append(section);
   }
   if(d.issues.length)fieldsSection('Structured data diagnostics',d.issues.map((v,i)=>({key:String(i+1),value:v})));
  }
  function fieldsSection(label:string,values:Field[]){
   if(!values.length)return;
   const section=document.createElement('details'),title=document.createElement('summary');title.textContent=t(label);section.append(title);
   for(const v of values){const row=document.createElement('div');row.className='v-field';const k=document.createElement('span'),value=document.createElement('span');k.textContent=v.key;value.textContent=v.value;row.append(k,value);section.append(row);}
   inspectTarget.append(section);
  }
  if(title==='State'){
   fieldsSection('Resources & economic definitions',e.fields.filter(f=>['resources','manpower','local_supplies','state_category','buildings_max_level_factor'].includes(f.key)));
   fieldsSection('Base politics & facilities (raw)',e.history.filter(f=>['owner','controller','add_core_of','add_claim_by','buildings','victory_points','set_demilitarized_zone','set_compliance','set_resistance','strategic_province_location','strategic_state_location'].includes(f.key)));
   fieldsSection('Access restrictions (raw)',e.fields.filter(f=>['impassable','force_link_ownership_to','impassable_ignored_links'].includes(f.key)));
   fieldsSection('All direct history assignments',e.history);
  }
  if(title==='Strategic region'){
   if(canEdit&&!e.lossy_utf8){const button=document.createElement('button');button.type='button';button.textContent=t('Edit strategic region');button.dataset.mapTools='true';button.addEventListener('click',()=>openRegionEditor(e));inspectTarget.append(button);for(const [key,open] of [['Strategic region structure',openRegionStructure],['Edit regional weather',openRegionWeather]] as const){const action=document.createElement('button');action.type='button';action.textContent=t(key);action.dataset.mapTools='true';action.addEventListener('click',()=>open(e));inspectTarget.append(action);}}
   const w=regionWeather(e);const section=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('Weather periods')+' ('+w.periods.length+')';section.append(summary);
   const note=document.createElement('small');note.textContent=t('Weather weights, not live weather or normalized probabilities.');section.append(note);
   for(const [i,p] of w.periods.entries()){const block=document.createElement('details'),header=document.createElement('summary');header.textContent=t('Period')+' '+(i+1)+' · '+p.between.join(' – ')+' · '+(p.temperature?p.temperature.join(' ~ ')+' °C':'?');block.append(header);
    for(const k of WEATHER_KEYS){if(!Object.prototype.hasOwnProperty.call(p.weights,k))continue;const row=document.createElement('div');row.className='v-field';const key=document.createElement('span'),v=document.createElement('span');key.textContent=t(k);v.textContent=p.weights[k]===null?t('Unresolved'):String(p.weights[k]);row.append(key,v);block.append(row);}section.append(block);}
   inspectTarget.append(section);if(w.issues.length)fieldsSection('Weather diagnostics',w.issues.map((value,i)=>({key:String(i+1),value})));
   fieldsSection('Weather & region definitions',e.fields.filter(f=>['weather','naval_terrain','static_modifiers'].includes(f.key)));
  }
  fieldsSection('All top-level assignments',e.fields.filter(f=>!['history','provinces'].includes(f.key)));
  const raw=document.createElement('details');const summary=document.createElement('summary');summary.textContent=t('Raw source')+(e.lossy_utf8?' (lossy UTF-8 display)':'');const pre=document.createElement('pre');pre.textContent=e.raw;raw.append(summary,pre);inspectTarget.append(raw);
 }
 function syncGpuSelection(ids:Set<number>,path:string){
  if(!gpu||!useGpu)return;
  gpu.setPalette(id=>fill(byId.get(id)!),id=>state(byId.get(id)!)?.impassable==='yes',ids);
  gpu.setSelection(path);schedule();
 }
 function select(id:number|null){
  selected=id;hi.removeAttribute('d');selectedLine.removeAttribute('d');
  const p=id===null?undefined:byId.get(id);
  const preferred:InspectorSection=mode==='region'?'region':stateMode()?'state':mode==='owner'?'overview':'province';mapInspector.reset((p?.id??'none')+':'+mode,p?t('Province ID')+' '+p.id+(p.state!==null?' · '+t('State ID')+' '+p.state:''):t('Inspect a region'),p?preferred:'overview',!!p&&railSelection.length>0,!!p);inspectTarget=mapInspector.target('overview');
  if(!p){syncGpuSelection(new Set<number>(), '');heading('Inspect a region');const diagnostics=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('Map details');diagnostics.append(summary);inspectTarget.append(diagnostics);inspectTarget=diagnostics;field('Provinces',b.provinces.length);field('States',Object.keys(b.states).length);field('Indexed source files',inventory?.files.length??'Not loaded');field('Railway definitions',rails?.length??'Not loaded');field('Supply records',supply?.length??'Not loaded');field('Special adjacencies',special?.length??'Not loaded');for(const [category,defs] of catalog)field(category+' definition blocks',defs.length);field('Strategic regions',Object.keys(b.regions).length);field('Impassable states',Object.values(b.states).filter(s=>s.impassable==='yes').length);field('Blocked province pairs',b.blocked_pairs==null?'Not loaded':blocked.size);field('Blocked pairs without shared edge',b.blocked_pairs==null?'Not loaded':blocked.size-drawnBlocked.size);status.textContent=mode==='owner'?b.political_status:t('Select a province or search an ID.');mapInspector.finish();return;}
  if(rasterDraft.size)field('Raster draft',rasterDraft.size+' · '+t('Atlas geometry reflects the current raster draft; external references require review.'));
  const editable=state(p);inspectTarget=mapInspector.target('state');if(canEdit&&editable)inspectorEditAction(editable,p);else if(canEdit&&p.kind==='land'){inspectTarget=mapInspector.target('province');const button=document.createElement('button');button.type='button';button.textContent=t('Edit province definition');button.dataset.mapTools='true';button.addEventListener('click',()=>openProvinceDefinition(p));inspectTarget.append(button);}
  inspectTarget=mapInspector.target('transport');transportActions(p);inspectTarget=mapInspector.target('environment');environmentActions(p);inspectTarget=mapInspector.target('placement');placementActions(p);inspectTarget=mapInspector.target('overview');
  const key=group(p),members=groups.get(key)||[p];hi.setAttribute('d',members.map(v=>v.path).join(''));
  const ids=new Set(members.map(v=>v.id)),outline=b.boundaries.filter(e=>ids.has(e.a)!==ids.has(e.b)).map(e=>e.path).join('');selectedLine.setAttribute('d',outline);syncGpuSelection(ids,outline);
  if(mode==='owner'&&owner(p)&&p.kind==='land'){heading('Base owner: '+(countryLabels.get(owner(p)!)||owner(p)));field('Country tag',owner(p));field('Land provinces',members.length);field('States',new Set(members.map(v=>v.state)).size);field('Color',validColor(b.country_colors[owner(p)!])?'Game color':'Fallback display color');field('Interpretation','Undated owner directive; not a resolved scenario.');}
  inspectTarget=mapInspector.target('province');heading('Province '+p.id);field('Type',p.kind);field('RGB',p.rgb);field('Terrain',p.terrain);field('Coastal (raw)',p.coastal);field('Continent ID',p.continent);field('State ID',p.state);field('Region ID',p.region);const provincePanel=inspectTarget,provinceDetails=document.createElement('details'),provinceSummary=document.createElement('summary');provinceSummary.textContent=t('Technical details');provinceDetails.append(provinceSummary);provincePanel.append(provinceDetails);inspectTarget=provinceDetails;field('Area (pixels)',p.area);const elevation=heightByProvince.get(p.id);if(elevation){field('Elevation mean (raw)',elevation.mean.toFixed(2));field('Elevation min / max (raw)',elevation.min+' / '+elevation.max);}field('Shared-edge neighbors',neighbors.get(p.id)?.size??0);field('Explicit blocked neighbors',b.blocked_pairs==null?'Not loaded':(blockedByProvince.get(p.id)||[]).map(n=>String(n)+(drawnBlocked.has(keyOf(p.id,n))?'':' (no shared edge)')).join(', ')||'None');inspectTarget=provincePanel;
  inspectTarget=mapInspector.target('environment');if(riverAudit){const r=riverAudit.byProvince.get(p.id);field('River cells',r?.cells??0);field('Interior river cells',r?.interior??0);field('Boundary-contact river cells',r?.boundary??0);field('Cross-province river links',r?.transitions??0);field('Boundary-following river links',r?.following??0);field('River interpretation','Geometric observations only; not game crossing rules.');}
  inspectTarget=mapInspector.target('province');if(localized.has('VICTORY_POINTS_'+p.id))field('Victory point name',localized.get('VICTORY_POINTS_'+p.id));
  inspectTarget=mapInspector.target('transport');if(rails!==null){const links=railByProvince.get(p.id)||[];field('Railway paths',links.length);for(const r of links)field('Railway line '+r.line,'Level '+r.level+' · '+r.provinces.join(' → '));}
  if(supply!==null){const nodes=supplyByProvince.get(p.id)||[];field('Supply node levels',nodes.map(r=>r.level).join(', ')||'Not specified');if(nodes.length&&rails!==null&&!railByProvince.has(p.id))field('Supply connectivity',t('No declared railway at this province; port and other supply routes require review.'));}
  if(special!==null){const records=specialByProvince.get(p.id)||[];field('Special adjacency references',records.length);for(const r of records)field('Adjacency line '+r.line,r.from+' ↔ '+r.to+' · '+(r.type||'unspecified type')+(r.through===null?'':' via '+r.through)+(r.rule?' · '+r.rule:'')+(r.comment?' · '+r.comment:''));}
  inspectTarget=mapInspector.target('province');if(mode==='metric'&&p.kind==='land'){const v=value(p);field(metric.label,v===undefined?'Not specified':v===null?'Unresolved / unsupported':v);}
  const pd=p.state===null?undefined:data.get(p.state);if(pd){if(pd.vp.has(p.id))field('Direct victory points',pd.vp.get(p.id)??'Unresolved');for(const [k,v] of pd.provinceBuildings.get(p.id)||[])field(displayKey(k)+' (province)',v??'Unresolved');}
  const s=state(p);inspectTarget=mapInspector.target('state');if(s)entityDetail('State',s);const r=b.regions[String(p.region)];inspectTarget=mapInspector.target('region');if(r)entityDetail('Strategic region',r);mapInspector.finish();
  query.value=stateMode()&&p.state!==null&&p.kind==='land'?String(p.state):mode==='region'?String(p.region):mode==='owner'&&owner(p)&&p.kind==='land'?owner(p)!:String(p.id);
  status.textContent=mode==='owner'?b.political_status:key.startsWith('province:')?t('Province ID')+' '+p.id:key.startsWith('state:')?t('State ID')+' '+p.state:key.startsWith('region:')?t('Region ID')+' '+p.region:t('Selected '+key.replace(':',' '));
 }
 function changeMode(){
  clearHover();mode=modeEl.value as Mode;fillMode=null;updateLegend();groups=new Map();
  for(const p of b.provinces){const k=group(p),a=groups.get(k);if(a)a.push(p);else groups.set(k,[p]);}
  query.placeholder=t(stateMode()?'State ID':mode==='region'?'Region ID':mode==='owner'?'Country TAG':'Province ID');select(selected);update();
 }
 function focus(ps:Province[]){
  clearHover();
  let x=Infinity,y=Infinity,r=-Infinity,bot=-Infinity;
  for(const p of ps){const q=provinceBounds.get(p.id)!;x=Math.min(x,q[0]);y=Math.min(y,q[1]);r=Math.max(r,q[2]);bot=Math.max(bot,q[3]);}
  if(!Number.isFinite(x))return;
  const w=Math.max((r-x)*1.5,(bot-y)*1.5*b.width/b.height,b.width/100),h=w*b.height/b.width;
  view=[(x+r-w)/2,(y+bot-h)/2,w,h];update();
 }
 el('v-find').addEventListener('submit',ev=>{
  ev.preventDefault();const q=query.value.trim();let ps:Province[]|undefined;
  if(mode==='owner'){ps=groups.get('owner:'+q.toUpperCase());if(!ps){const tags=[...countryLabels].filter(([,v])=>v.toLowerCase()===q.toLowerCase());if(tags.length===1)ps=groups.get('owner:'+tags[0][0]);}}
  else if(stateMode()||mode==='region'){const prefix=stateMode()?'state:':'region:';ps=groups.get(prefix+q);if(!ps){const dict=stateMode()?b.states:b.regions;const match=Object.values(dict).find(e=>e.name?.toLowerCase()===q.toLowerCase());if(match)ps=groups.get(prefix+match.id);else{const named=Object.values(dict).filter(e=>label(e).toLowerCase()===q.toLowerCase()||sourceLabel(e.source,e.name).toLowerCase()===q.toLowerCase());if(named.length===1)ps=groups.get(prefix+named[0].id);}}}
  else{const p=byId.get(Number(q));if(p)ps=[p];else{const hits=b.provinces.filter(p=>localized.get('VICTORY_POINTS_'+p.id)?.toLowerCase()===q.toLowerCase());if(hits.length===1)ps=hits;}}
  if(!ps?.length){
   if(mode==='region'){
    const e=b.regions[q]||Object.values(b.regions).find(r=>r.name?.toLowerCase()===q.toLowerCase());
    if(e&&Array.isArray(e.members)&&e.members.length===0){
     select(null);mapInspector.reset('empty-region:'+e.id,label(e),'region');inspectTarget=mapInspector.target('region');entityDetail('Strategic region',e);
     field('Geometry','No provinces assigned');mapInspector.finish();status.textContent='Empty strategic region '+e.id+' — definition retained; no map area.';
     query.value=String(e.id);return;
    }
   }
   status.textContent=t('Region not found');return;
  }
  select(ps[0].id);focus(ps);
 });
 function fallback(message:string){
  clearHover();useGpu=false;renderer.value='svg';canvas.hidden=true;svg.style.display='';lastGpuFrame=0;perf.textContent=message;perf.title=message;update();
 }
 function gpuEdges(){const edges:number[]=[];for(const e of b.boundaries){const a=byId.get(e.a),c=byId.get(e.b)!;let mask=0;for(const name of classifyBorder(a,c,b.states))mask|=bit(name);const isBlocked=blocked.has(keyOf(e.a,e.b));if(isBlocked)mask|=bit('blocked');if(mask)segments(isBlocked?stitchSegments(e.path):e.path,mask,edges);}return new Float32Array(edges);}
 function activateRenderer(){
  clearHover();if(renderer.value==='svg'){fallback('SVG');return;}
  try{
   if(!gpu)gpu=new GpuMap(canvas,b.provinces,gpuEdges());
   useGpu=true;svg.style.display='none';canvas.hidden=false;lastGpuFrame=0;
   perf.textContent='WebGL 2 · initialized';perf.title=gpu.rendererInfo+' | mesh build '+gpu.buildMs.toFixed(0)+' ms';
   select(selected);update();
  }catch(e){gpu=null;fallback('WebGL unavailable: '+String(e));}
 }
 renderer.addEventListener('change',activateRenderer);
 canvas.addEventListener('webglcontextlost',()=>{gpu=null;renderer.querySelector<HTMLOptionElement>('option[value="gpu"]')!.disabled=true;fallback('WebGL context lost; SVG restored. Reload to retry.');});
 metricEl.addEventListener('change',()=>{metric=metrics[Number(metricEl.value)]||metrics[0];changeMode();});
 modeEl.addEventListener('change',changeMode);for(const name of ORDER)el<HTMLInputElement>('v-'+name).addEventListener('change',visibility);crisp.addEventListener('change',visibility);adaptive.addEventListener('change',update);
 el('v-back').addEventListener('click',()=>{if(!hasSessionChanges()||window.confirm('Discard session edits and return?'))location.reload();});el('v-fit').addEventListener('click',fit);
 function point(x:number,y:number){const p=projection(view,rect.width,rect.height);if(p.scale<=0)return null;return {x:(x-rect.left-p.x)/p.scale,y:(y-rect.top-p.y)/p.scale};}
 function zoom(x:number,y:number,f:number){if(rect.width<=0||rect.height<=0)return;const next=zoomView(view,rect.width,rect.height,x-rect.left,y-rect.top,f,b.width/100,b.width*4);if(next[2]===view[2])return;view=next;moving();}
 viewport.addEventListener('wheel',e=>{e.preventDefault();zoom(e.clientX,e.clientY,Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.003));},{passive:false});
 for(const [id,f] of [['v-in',.8],['v-out',1.25]] as const)el(id).addEventListener('click',()=>{zoom(rect.left+rect.width/2,rect.top+rect.height/2,f);});
 const hoverLabel=el('v-hover-label'),hoverEnabled=el<HTMLInputElement>('v-hover-enabled');
 let hoverKey='',lastHoverPick=-Infinity,lastCameraMove=-Infinity;
 function clearHover(){
  hoverLabel.hidden=true;
  if(!hoverKey)return;
  hoverKey='';hoverPath.removeAttribute('d');
  if(useGpu&&gpu){gpu.setHover(new Set());schedule();}
 }
 function hover(e:PointerEvent){
  if(!hoverEnabled.checked||e.pointerType==='touch'||(e.target instanceof Element&&e.target.closest('nav'))){clearHover();return;}
  const now=performance.now();
  if(now-lastCameraMove<120||now-lastHoverPick<80)return;
  lastHoverPick=now;
  const xy=point(e.clientX,e.clientY),id=xy?(useGpu&&gpu?gpu.pick(xy.x,xy.y):pickSvg(xy.x,xy.y)):null;
  const p=id===null?undefined:byId.get(id);
  if(!p){clearHover();return;}
  const key=group(p),s=state(p),r=b.regions[String(p.region)];
  if(key!==hoverKey){
   hoverKey=key;
   const members=groups.get(key)||[p];
   if(useGpu&&gpu){gpu.setHover(new Set(members.map(m=>m.id)));schedule();}
   else if(members.length<=500)hoverPath.setAttribute('d',members.map(m=>m.path).join(''));
   else hoverPath.removeAttribute('d');
  }
  hoverLabel.textContent=stateMode()&&s&&p.kind==='land'?label(s)+' · '+t('State')+' '+s.id:
   mode==='region'&&r?label(r)+' · '+t('Strategic region')+' '+r.id:
   mode==='owner'&&owner(p)&&p.kind==='land'?(countryLabels.get(owner(p)!)||owner(p))+' · Base owner':
   t('Province '+p.id)+(s?' · '+label(s):' · '+t(p.kind));
  const vp=data.get(p.state??-1)?.vp;if(vp?.has(p.id)){const n=localized.get('VICTORY_POINTS_'+p.id);hoverLabel.textContent+=' · '+(n?n+' · ':'')+'VP '+(vp.get(p.id)??'unresolved');}
  if(overlayLayers.has('industry')&&s){const d=data.get(s.id);if(d)hoverLabel.textContent+=' · C/M/D '+factoryCounts(d).text;}
  if(mode==='metric'&&p.kind==='land'){const v=value(p);hoverLabel.textContent+=' · '+t(metric.label)+': '+(v===undefined?'not specified':v===null?'unresolved':v);}
  hoverLabel.hidden=false;
  hoverLabel.style.left=Math.max(4,Math.min(e.clientX-rect.left+14,rect.width-hoverLabel.offsetWidth-4))+'px';
  hoverLabel.style.top=Math.max(4,Math.min(e.clientY-rect.top+16,rect.height-hoverLabel.offsetHeight-4))+'px';
 }
 hoverEnabled.addEventListener('change',clearHover);
 viewport.addEventListener('pointerleave',clearHover);
 let drag:{id:number;x:number;y:number;moved:boolean}|null=null;
 viewport.addEventListener('pointerdown',e=>{if(e.button!==0||drag||(e.target instanceof Element&&e.target.closest('nav')))return;clearHover();drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};viewport.setPointerCapture(e.pointerId);});
 viewport.addEventListener('pointermove',e=>{if(!drag){hover(e);return;}if(drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;const a=point(drag.x,drag.y),c=point(e.clientX,e.clientY);if(a&&c){view[0]+=a.x-c.x;view[1]+=a.y-c.y;moving();}drag.x=e.clientX;drag.y=e.clientY;drag.moved=true;});
 viewport.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){if(!drag.moved){const p=point(e.clientX,e.clientY);select(!p?null:useGpu&&gpu?gpu.pick(p.x,p.y):pickSvg(p.x,p.y));}drag=null;}});
 viewport.addEventListener('lostpointercapture',()=>{drag=null;});viewport.addEventListener('pointercancel',()=>{drag=null;});
 function refreshCount(){el('v-count').textContent=language==='ko'?b.provinces.length.toLocaleString()+' 프로빈스 · '+Object.keys(b.states).length+' 주 · '+Object.keys(b.regions).length+' 전략 지역':b.provinces.length.toLocaleString()+' provinces · '+Object.keys(b.states).length+' states · '+Object.keys(b.regions).length+' regions';}
 domainLabelsEnglish=false;const domainTranslations=Array.from(document.querySelectorAll<HTMLElement>('dialog[data-studio-domain]')).map(root=>staticTranslator(root));for(const translate of domainTranslations)translate(language);
 const projectSave=el<HTMLButtonElement>('v-save-project');let projectSaving=false;
 projectSave.hidden=!canEdit;
 projectSave.addEventListener('click',async()=>{
  if(!canEdit||edits.isInvalid||projectSaving||exporting||envBusy||rasterBusy)return;
  projectSaving=true;projectSave.disabled=true;
  try{
   const payload=JSON.stringify(projectPayload());
   await invoke<{id:string;bytes:number}>('save_project_checkpoint',{payload});
   status.textContent=t('Checkpoint saved');
  }catch(err){status.textContent=t('Checkpoint save failed')+': '+String(err);}
  finally{projectSaving=false;projectSave.disabled=!canEdit||edits.isInvalid;}
 });
 function canRestoreCheckpoint(){return canEdit&&!edits.isInvalid&&inventory!==null&&!projectSaving&&!exporting&&!envBusy&&!rasterBusy&&!hasSessionChanges()&&!edits.canUndo&&!edits.canRedo;}
 function checkpointProvincePlan(raw:string){
  const batch=provinceSplitCheckpoint(raw,originalStates,originalRegions);
  if(batch){
   const steps=batch.map(step=>{
    const source=byId.get(step.plan.source);if(!source||source.kind!=='land'||source.state!==step.plan.state||source.region!==step.plan.region)throw Error('Province identity baseline unavailable');
    validateSplitPlan(step.plan,{...step.plan,terrain:source.terrain,continent:source.continent},b.provinces);
    return {identity:{kind:'split' as const,plan:step.plan},source,beforeState:step.beforeState,beforeRegion:step.beforeRegion,membership:{state:step.state,region:step.region}};
   });return {...steps[0],steps};
  }
  const identity=provinceIdentityCheckpoint(raw);if(!identity)return undefined;
  const p=identity.plan,source=byId.get(p.source),beforeState=originalStates.get(p.state),beforeRegion=originalRegions.get(p.region);
  if(!source||source.kind!=='land'||source.state!==p.state||source.region!==p.region||!beforeState||!beforeRegion)throw Error('Province identity baseline unavailable');
  const membership=provinceIdentityMembership(raw,identity,beforeState,beforeRegion);
  if(identity.kind==='split'){validateSplitPlan(identity.plan,{source:source.id,state:beforeState.id,region:beforeRegion.id,rect:identity.plan.rect,terrain:source.terrain,continent:source.continent},b.provinces);}
  else{const target=byId.get(identity.plan.target);if(!target||target.kind!=='land'||target.state!==p.state||target.region!==p.region||source.area!==identity.plan.pixels||b.provinces.some(q=>q.id>source.id))throw Error('Stale merge baseline');}
  return {identity,source,beforeState,beforeRegion,membership,steps:undefined};
 }
 function checkpointMapPlan(raw:string,tags=effectiveCountryTags()){return planTopologyCheckpoint(raw,{states:originalStates,regions:originalRegions,province:id=>byId.get(id),stateNames:stateNameCatalogs,regionNames:regionNameCatalogs,categories:categoryDefinitions(),tags,capitalReady:capitalLoaded,capitalStates:new Set(capitals.flatMap(c=>c.state===null?[]:[c.state]))})??planMapRestore(raw,{states:originalStates,definitions:originalDefinitions,province:id=>byId.get(id),catalog:definitionCatalog,nameCatalogs:stateNameCatalogs,vpNameCatalogs,transportOriginals:originalTransport,placementOriginals:originalPlacement,stateCatalogs:{categories:categoryDefinitions(),resources:resourceDefinitions(),buildings:buildingDefinitions(),tags},regions:originalRegions,regionNameCatalogs,navalCatalog,isSeaRegion:e=>e.members.length>0&&e.members.every(id=>{const p=byId.get(id);return !!p&&p.kind!=='land';})});}
 type RestoredMap={raster:{id:number;value:RasterDraft}[];environment:{id:number;value:EnvironmentDraft}[];transport:{id:number;value:string}[];placement:{id:number;value:string}[];states:{id:number;value:Entity|undefined}[];regions:{id:number;value:Entity|undefined}[];definitions:{id:number;value:ProvinceProperties}[]};
 let checkpointMap:RestoredMap|undefined;
 let checkpointTraitRaw:string|undefined;
 async function loadCheckpointTraits(raw:string,plan:TraitRestorePlan){
  checkpointTraitRaw=undefined;
  if(plan.country.length||plan.unit.length){
   const country=await loadCountryTraitScan();if(!country.complete)throw Error('Incomplete country trait catalog');
   const unit=await loadOriginalUnitTraits();if(!unit.complete)throw Error('Incomplete unit trait catalog');
  }
  if(plan.advisor)await loadAdvisorTagSources();
  validateTraitCheckpoint(plan,originalCountryTraitIds,originalUnitTraits,advisorTagSources);
  if(!canRestoreCheckpoint())throw Error('Session no longer clean');checkpointTraitRaw=raw;
 }
 function restoreTraits(raw:string,plan:TraitRestorePlan){
  if(checkpointTraitRaw!==raw)throw Error('Trait baseline unavailable');
  type Snapshot={country:CountryTraitDraft[];unit:UnitTraitDraft[];advisor:AdvisorCategoryDraft|null};
  const snapshot=():Snapshot=>({country:countryTraitDrafts,unit:unitTraitDrafts,advisor:advisorCategoryDraft});
  let current=snapshot();const before=current;
  const after:Snapshot={country:plan.country,unit:plan.unit,advisor:plan.advisor?.draft??null};
  const apply=(batch:readonly EditReplacement<Snapshot>[])=>{
   const [next]=prepareReplacements(batch,id=>id===1?current:undefined,e=>e.after);
   const live=snapshot();if(batch.length!==1||live.country!==current.country||live.unit!==current.unit||live.advisor!==current.advisor)throw Error('Stale trait restore transaction');
   validateTraitCheckpoint({country:next.country,unit:next.unit,advisor:next.advisor?{draft:next.advisor,original:plan.advisor!.original}:null},originalCountryTraitIds,originalUnitTraits,advisorTagSources);
   const rollback:(()=>void)[]=[];
   function step<T>(a:T,b:T,adapter:(entries:readonly EditReplacement<T>[])=>void){if(a===b)return;adapter([{id:1,before:a,after:b}]);rollback.push(()=>adapter([{id:1,before:b,after:a}]));}
   try{
    if(next===before){step(current.advisor,next.advisor,applyAdvisorCategory);step(current.unit,next.unit,applyUnitTraits);step(current.country,next.country,applyCountryTraits);}
    else{step(current.country,next.country,applyCountryTraits);step(current.unit,next.unit,applyUnitTraits);step(current.advisor,next.advisor,applyAdvisorCategory);}
   }catch(error){for(const undo of rollback.reverse())undo();throw error;}current=next;
  };
  if(edits.commit([{id:1,before,after}],apply)){refreshCheckpointRestored();}
 }
 let checkpointCharacterRaw:string|undefined;
 async function loadCheckpointCharacters(raw:string,plan:CharacterRestorePlan){
  checkpointCharacterRaw=undefined;
  const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/characters\/.+\.txt$/i.test(p))??[];
  if(!paths.length||paths.length>4000||paths.some(p=>!/^common\/characters\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat character catalog required');
  const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),160*1024*1024);
  if(!read.complete)throw Error('Incomplete character source catalog');
  const ids=validateCharacterCheckpointSources(plan,read.value.map(s=>({...s,origin:'source' as const})));
  const changes=plan.originals.flatMap(d=>d.changes),roles=changes.map(c=>originalTraitRole(c.field)),political=changes.filter(c=>originalPoliticalRole(c.field)&&c.value!=='remove');
  const drafts=plan.drafts;
  if(drafts.some(d=>d.leaders?.length||d.runtime?.kind==='civil_war')||political.some(c=>originalPoliticalRole(c.field)==='country_leader'))await loadLeaderTypes();
  if(drafts.some(d=>d.advisors?.length||d.leaders?.some(l=>l.traits?.length))||roles.some(r=>r==='country_leader'||r==='advisor'))await loadAdvisorTraits();
  if(drafts.some(d=>d.advisors?.length)||political.some(c=>originalPoliticalRole(c.field)==='advisor'))await loadAdvisorSlots();
  if(drafts.some(d=>d.military?.traits?.length)||roles.some(r=>r==='corps_commander'||r==='field_marshal'||r==='navy_leader'))await loadUnitTraits();
  if(drafts.some(d=>d.scientist)||roles.includes('scientist'))loadedScientists=await loadScientists();
  if(drafts.some(d=>[...conditionFocusIds(d.military?.visible),...conditionFocusIds(d.scientist?.visible),...(d.advisors??[]).flatMap(a=>[...conditionFocusIds(a.rules?.visible),...conditionFocusIds(a.rules?.available)])].length)){const scan=await loadFocusIds();if(!scan.complete)throw Error('Incomplete national focus catalog');}
  if(!canRestoreCheckpoint())throw Error('Session no longer clean');
  characterSourceIds=ids;checkpointCharacterRaw=raw;
 }
 function restoreCharacters(raw:string,plan:CharacterRestorePlan){
  if(checkpointCharacterRaw!==raw)throw Error('Character baseline unavailable');
  const snapshot=():CharacterRestorePlan=>({drafts:characterDrafts,originals:originalCharacterDrafts,references:countryReferenceDrafts});
  let current=snapshot();const before=current;
  const apply=(batch:readonly EditReplacement<CharacterRestorePlan>[])=>{
   const [next]=prepareReplacements(batch,id=>id===1?current:undefined,e=>e.after);
   const live=snapshot();
   if(batch.length!==1||live.drafts!==current.drafts||live.originals!==current.originals||live.references!==current.references)throw Error('Stale character restore transaction');
   validateIndependentRecruitments(next.drafts,next.references);validateRuntimeInitialAssignments(next.drafts,next.references);
   const rollback:(()=>void)[]=[];
   function step<T>(a:T,b:T,adapter:(entries:readonly EditReplacement<T>[])=>void){if(a===b)return;adapter([{id:1,before:a,after:b}]);rollback.push(()=>adapter([{id:1,before:b,after:a}]));}
   try{
    // On undo remove recruitment before removing the identities it references.
    if(next===before){step(current.references,next.references,applyCountryReferences);step(current.originals,next.originals,applyOriginalCharacterDrafts);step(current.drafts,next.drafts,applyCharacterDrafts);}
    else{step(current.drafts,next.drafts,applyCharacterDrafts);step(current.originals,next.originals,applyOriginalCharacterDrafts);step(current.references,next.references,applyCountryReferences);}
   }catch(error){for(const undo of rollback.reverse())undo();throw error;}
   current=next;
  };
  if(edits.commit([{id:1,before,after:plan}],apply)){refreshCheckpointRestored();}
 }
 let checkpointIdeologyOriginals:Map<string,string>|undefined;
 async function loadCheckpointIdeologies(plan:IdeologyRestorePlan,tags=effectiveCountryTags()){
  const paths=inventory?.files.map(f=>f.path).filter(p=>/^common\/ideologies\/.+\.txt$/i.test(p))??[];
  if(!paths.length||paths.length>500||paths.some(p=>!/^common\/ideologies\/[^/]+\.txt$/i.test(p)))throw Error('Complete flat ideology catalog required');
  const read=await readCatalogSources(paths,path=>invoke<string>('read_vanilla_source',{path}),80*1024*1024);
  if(!read.complete)throw Error('Incomplete ideology source catalog');
  const originals=new Map(read.value.map(s=>[s.path,s.raw]));
  validateIdeologyCheckpoint(plan,originals,tags);
  if(!canRestoreCheckpoint())throw Error('Session no longer clean');
  checkpointIdeologyOriginals=originals;
 }
 function restoreIdeologies(plan:IdeologyRestorePlan){
  if(!checkpointIdeologyOriginals)throw Error('Ideology baseline unavailable');
  const source=validateIdeologyCheckpoint(plan,checkpointIdeologyOriginals,effectiveCountryTags());
  const raws=[...checkpointIdeologyOriginals.values()];
  // Ensure leader subtype catalog can be derived before publishing.
  leaderIdeologyTypes(raws,plan.ideologyDrafts,plan.ideologyTypeExtensions);
  const snapshot=():IdeologyRestorePlan=>({ideologyDrafts,ideologyColorEdits,ideologyLocEdits,ideologyTypeExtensions,ideologyRuleEdits,ideologyModifierEdits,ideologyAttributeEdits,ideologyIcons,ideologyFactionNames});
  let current=snapshot();const originals=checkpointIdeologyOriginals;
  const apply=(batch:readonly EditReplacement<IdeologyRestorePlan>[])=>{
   const [next]=prepareReplacements(batch,id=>id===1?current:undefined,e=>e.after);
   if(batch.length!==1||Object.keys(current).some(k=>snapshot()[k as keyof IdeologyRestorePlan]!==current[k as keyof IdeologyRestorePlan]))throw Error('Stale ideology restore transaction');
   validateIdeologyCheckpoint(next,originals,effectiveCountryTags());
   const types=leaderIdeologyTypes(raws,next.ideologyDrafts,next.ideologyTypeExtensions);
   validateCharacterDrafts(effectiveCharacterSourceIds(),characterDrafts,types,effectiveAdvisorTraits(),effectiveUnitCatalog());
   ideologySource=source;leaderIdeologyRaws=raws;
   ({ideologyDrafts,ideologyColorEdits,ideologyLocEdits,ideologyTypeExtensions,ideologyRuleEdits,ideologyModifierEdits,ideologyAttributeEdits,ideologyIcons,ideologyFactionNames}=next);
   current=next;
  };
  if(edits.commit([{id:1,before:current,after:plan}],apply)){refreshCheckpointRestored();}
 }
 function checkpointNewCountries(raw:string){
  const plans=planNewCountryCheckpoint(raw,politicalTags,originalStates,new Set(capitals.flatMap(c=>c.state===null?[]:[c.state])));
  if(!plans)return undefined;
  if(!capitalLoaded)throw Error('Country catalog unavailable');
  return plans.map(plan=>{
   const request=plan.request;
   if(Object.prototype.hasOwnProperty.call(b.country_colors,request.tag)||capitals.some(c=>c.tag===request.tag))throw Error('Country identity already exists');
   const transfers=new Set(creationTransfers(request).map(s=>s.id));
   const states=creationStateEdits(request).map(row=>{
    const before=originalStates.get(row.id);
    if(!before||b.states[String(row.id)]!==before)throw Error('Stale country state session');
    const raw=plan.texts[before.source],parsed=directFields(raw,before.id),prior=directFields(before.raw,before.id),owner=transfers.has(row.id)?request.tag:before.base_owner;
    if(parsed.history.filter(f=>f.key==='owner').length!==1||parsed.history.find(f=>f.key==='owner')?.value!==owner||parsed.history.some(f=>f.key==='add_core_of'&&f.value===request.tag)!==(request.coreIds??[...transfers]).includes(row.id)||parsed.history.some(f=>f.key==='add_claim_by'&&f.value===request.tag)!==(request.claimIds??[]).includes(row.id)||parsed.fields.find(f=>f.key==='provinces')?.value!==prior.fields.find(f=>f.key==='provinces')?.value)throw Error('Invalid prepared state political edit');
    const after:Entity={...before,...parsed,raw,base_owner:owner};return {before,after};
   });
   const path=creationPaths(request).history,capital=capitalDefinition(plan.texts[path],path,new Set(originalStates.keys()));
   if(capital.tag!==request.tag||capital.state!==request.capital)throw Error('Invalid prepared capital');
   const draft:CreatedCountry={plan,states,capital};return draft;
  });
 }
 function restoreNewCountries(drafts:CreatedCountry[]){
  const entries=drafts.map((after,index)=>({id:nextCountryDraftId+index,before:undefined,after}));
  const apply=(batch:readonly EditReplacement<CreatedCountry|undefined>[])=>{
   prepareReplacements(batch,id=>createdCountries.get(id),e=>e);
   const adding=batch.every(e=>!e.before&&!!e.after),removing=batch.every(e=>!!e.before&&!e.after);
   if(!adding&&!removing)throw Error('Invalid new country restore transaction');
   validateCountryBatch(adding?[...countryDraftsList().map(d=>d.plan),...batch.map(e=>e.after!.plan)]:countryDraftsList().filter(d=>!batch.some(e=>e.before===d)).map(d=>d.plan));
   const ordered=adding?[...batch]:[...batch].reverse(),applied:EditReplacement<CreatedCountry|undefined>[]=[];
   try{for(const e of ordered){applyNewCountry([e]);applied.push(e);}}
   catch(error){for(const e of applied.reverse())applyNewCountry([{id:e.id,before:e.after,after:e.before}]);throw error;}
  };
  if(edits.commit<CreatedCountry|undefined>(entries,apply)){nextCountryDraftId+=drafts.length;refreshCheckpointRestored();}
 }
 function checkpointCountryPlan(raw:string){
  const plan=planCountryCheckpoint(raw,new Set(politicalTags),new Set(originalStates.keys()));if(!plan)return undefined;
  if(!capitalLoaded)throw Error('Country catalog unavailable');
  for(const d of plan.capitals){const matches=capitals.filter(c=>c.tag===d.tag);if(matches.length!==1||matches[0].source!==d.path||matches[0].state===null||matches[0].state===d.state)throw Error('Stale capital projection');}
  return plan;
 }
 function restoreCountryCheckpoint(plan:CountryRestorePlan){
  const before={capitals:plan.capitals.map(d=>({id:capitals.findIndex(c=>c.tag===d.tag&&c.source===d.path)+1,value:countryDrafts.get(d.path)})),color:countryColorDraft,names:countryNameEdits,cultures:countryCultureDrafts,flags:countryFlagDrafts,politics:countryPoliticsDrafts,references:countryReferenceDrafts};
  const after={capitals:plan.capitals.map((d,i)=>({id:before.capitals[i].id,value:d as CountryCapitalChange|undefined})),color:plan.color,names:plan.names,cultures:plan.cultures,flags:plan.flags,politics:plan.politics,references:plan.references};
  let current:typeof before=before;
  const apply=(batch:readonly EditReplacement<typeof before>[])=>{
   const [next]=prepareReplacements(batch,id=>id===1?current:undefined,e=>e.after);if(batch.length!==1)throw Error('Invalid country restore transaction');
   const undo:(()=>void)[]=[];
   function step<T>(a:T,b:T,adapter:(entries:readonly EditReplacement<T>[])=>void){if(a===b)return;adapter([{id:1,before:a,after:b}]);undo.push(()=>adapter([{id:1,before:b,after:a}]));}
   try{
    if(next.capitals.length){const entries=next.capitals.map((d,i)=>({id:d.id,before:current.capitals[i].value,after:d.value}));applyCountryCapital(entries);undo.push(()=>applyCountryCapital(entries.map(e=>({id:e.id,before:e.after,after:e.before}))));}
    step(current.color,next.color,applyCountryColor);step(current.names,next.names,applyCountryNames);step(current.cultures,next.cultures,applyCountryCultures);step(current.flags,next.flags,applyCountryFlags);step(current.politics,next.politics,applyCountryPolitics);step(current.references,next.references,applyCountryReferences);
   }catch(error){for(const rollback of undo.reverse())rollback();throw error;}current=next;
  };
  if(edits.commit([{id:1,before,after}],apply)){refreshCheckpointRestored();}
 }
 function refreshCheckpointRestored(){
  if(edits.isGrouping)return;
  try{refreshAfterTransaction(true);status.textContent=t('Checkpoint restored');}catch(error){status.textContent=t('Checkpoint restored')+' · '+String(error);}
 }
 function checkCompositeTopology(raw:string,slices:ReturnType<typeof compositeCheckpoint>){
  if(!slices)return;
  const data=JSON.parse(raw) as {newCountry:unknown[];countryChanges:unknown[]};
  if(!data.newCountry.length&&!data.countryChanges.length)return;
  const map=slices.find(s=>s.kind==='map');if(!map)return;
  if(checkpointProvincePlan(map.raw)||planTopologyCheckpoint(map.raw,{states:originalStates,regions:originalRegions,province:id=>byId.get(id),stateNames:stateNameCatalogs,regionNames:regionNameCatalogs,categories:categoryDefinitions(),tags:checkpointCountryTags(raw,politicalTags),capitalReady:capitalLoaded,capitalStates:new Set(capitals.flatMap(c=>c.state===null?[]:[c.state]))}))throw Error('Restore map topology separately from new countries or capital edits');
 }
 let verifiedCheckpointRaw:string|undefined;
 function restoreCheckpoint(raw:string){
  if(!canRestoreCheckpoint())throw Error('Start a clean session before restoring');
  if(verifiedCheckpointRaw!==raw)throw Error('Checkpoint preflight required');
  verifiedCheckpointRaw=undefined;
  const slices=compositeCheckpoint(raw);
  checkCompositeTopology(raw,slices);
  const before=JSON.stringify(projectPayload()),previousSelection=selected,previousDraftId=nextCountryDraftId;
  try{
   edits.group(()=>{
    if(slices){for(const slice of slices)restoreCheckpointSlice(slice.raw,true);}
    else restoreCheckpointSlice(raw);
    verifyCheckpointRoundTrip(raw,JSON.stringify(projectPayload()));
   });
  }catch(error){
   try{verifyCheckpointRoundTrip(before,JSON.stringify(projectPayload()));}catch{edits.invalidate();}
   if(edits.isInvalid)quarantineSession();else{selected=previousSelection;nextCountryDraftId=previousDraftId;refreshAfterTransaction(true);}
   throw error;
  }
  refreshCheckpointRestored();
 }
 function restoreCheckpointSlice(raw:string,composite=false){
  const scripts=sharedDraftFromPayload(raw);if(scripts){edits.commit([{id:1,before:sharedScriptEdits,after:scripts}],applySharedDraft);return;}
  const content=contentDraftFromPayload(raw);if(content){edits.commit([{id:1,before:contentEdits,after:content}],applyContentDrafts);return;}
  const gfx=gfxDraftFromPayload(raw);if(gfx){edits.commit([{id:1,before:gfxEdits,after:gfx}],applyGfxDraft);return;}
  const traits=traitCheckpoint(raw);if(traits){restoreTraits(raw,traits);return;}
  const characters=characterCheckpoint(raw,new Set(composite?effectiveCountryTags():politicalTags),composite);if(characters){restoreCharacters(raw,characters);return;}
  const ideologies=ideologyCheckpoint(raw);if(ideologies){restoreIdeologies(ideologies);return;}
  const newCountries=checkpointNewCountries(raw);if(newCountries){restoreNewCountries(newCountries);return;}
  const countryPlan=checkpointCountryPlan(raw);if(countryPlan){restoreCountryCheckpoint(countryPlan);return;}
  const identityPlan=checkpointProvincePlan(raw);
  if(identityPlan){
   if(!rasterGrid)throw Error('Exact raster baseline unavailable');
   const {identity,source,beforeState,beforeRegion,membership}=identityPlan;
   const afterState:Entity={...beforeState,...membership.state,...directFields(membership.state.raw,beforeState.id)},afterRegion:Entity={...beforeRegion,...membership.region};
   if(identity.kind==='split'){
    const sessions:NewProvinceSession[]=[];
    for(const step of identityPlan.steps??[{identity,source,beforeState,beforeRegion,membership}]){
     const plan=step.identity.plan,previous=sessions[sessions.length-1],plans=[...sessions.map(s=>s.plan),plan];
     const draft=splitBatchDraft(rasterGrid,plans,splitBaseline()),geometry=rebuildRasterGeometry(rasterGrid,draft,originalGeometry,originalInterfaces,new Set(plans.map(p=>p.id))),shape=geometry.geometry.get(plan.id);
     if(!shape)throw Error('Missing restored province geometry');
     const province:Province={...step.source,id:plan.id,rgb:plan.rgb,terrain:plan.terrain,continent:plan.continent,coastal:'false',area:shape.area,path:shape.path};
     // Reuse the exact preceding entity object so journal identity survives replay.
     const statePrevious=[...sessions].reverse().find(s=>s.afterState.id===step.beforeState.id)?.afterState??step.beforeState;
     const regionPrevious=[...sessions].reverse().find(s=>s.afterRegion.id===step.beforeRegion.id)?.afterRegion??step.beforeRegion;
     sessions.push({previous,plan,province,source:step.source,beforeState:statePrevious,beforeRegion:regionPrevious,afterState:{...statePrevious,...step.membership.state,...directFields(step.membership.state.raw,statePrevious.id)},afterRegion:{...regionPrevious,...step.membership.region},draft,geometry});
    }
    // restoreCheckpoint already owns the atomic group and its rollback.
    commitSplitSequence(edits,sessions,applyNewProvince);
    selected=sessions[sessions.length-1]!.plan.id;
   }else{
    const plan=identity.plan,target=byId.get(plan.target),definition=currentDefinitions.get(source.id);
    if(!target||!definition)throw Error('Merge definition unavailable');
    const draft=mergeDraft(rasterGrid,plan,rasterLand),geometry=rebuildRasterGeometry(rasterGrid,draft,originalGeometry,originalInterfaces,new Set(),new Set([source.id]));
    const next:MergeSession={plan,source,target,beforeState,afterState,beforeRegion,afterRegion,draft,geometry,index:b.provinces.indexOf(source),definition};
    if(edits.commit<MergeSession|undefined>([{id:source.id,before:undefined,after:next}],applyMergedProvince))selected=target.id;
   }
   refreshCheckpointRestored();return;
  }

  const plan=checkpointMapPlan(raw),environment=planEnvironmentRestore(plan.environment,environmentBases,environmentDrafts),raster=planRasterRestore(plan.pixels,rasterGrid,rasterDraft,rasterLand,rasterAreas);
  const before:RestoredMap={raster:raster.map(e=>({id:e.id,value:e.before})),environment:environment.map(e=>({id:e.id,value:e.before})),transport:plan.transport.map(e=>({id:e.id,value:e.before})),placement:plan.placement.map(e=>({id:e.id,value:e.before})),states:plan.states.map(e=>({id:e.id,value:e.before})),regions:plan.regions.map(e=>({id:e.id,value:e.before})),definitions:plan.definitions.map(e=>({id:e.id,value:e.before}))};
  const after:RestoredMap={raster:raster.map(e=>({id:e.id,value:e.after})),environment:environment.map(e=>({id:e.id,value:e.after})),transport:plan.transport.map(e=>({id:e.id,value:e.after})),placement:plan.placement.map(e=>({id:e.id,value:e.after})),states:plan.states.map(e=>({id:e.id,value:e.after})),regions:plan.regions.map(e=>({id:e.id,value:e.after})),definitions:plan.definitions.map(e=>({id:e.id,value:e.after}))};
  // Only called after native readForRestore confirms all file baselines and validators.
  if(plan.transport.length&&!transportReady())throw Error('Transport catalog unavailable');
  for(const e of plan.transport)if(currentTransport.get(TRANSPORT_PATHS[e.id-1])!==e.before)throw Error('Stale transport session');
  for(const e of plan.placement){const path=PLACEMENT_PATHS[e.id-1];if(currentPlacement.has(path)&&currentPlacement.get(path)!==e.before)throw Error('Stale placement session');}
  for(const e of plan.placement){const path=PLACEMENT_PATHS[e.id-1];if(!originalPlacement.has(path)){originalPlacement.set(path,e.before);currentPlacement.set(path,e.before);}}
  checkpointMap=before;
  const apply=(batch:readonly EditReplacement<RestoredMap>[])=>{
   const [next]=prepareReplacements(batch,id=>id===1?checkpointMap:undefined,e=>e.after);
   if(batch.length!==1||!checkpointMap)throw Error('Invalid checkpoint transaction');
   const previous=checkpointMap;
   const raster=next.raster.map((e,i)=>({id:e.id,before:previous.raster[i].value,after:e.value}));
   const environment=next.environment.map((e,i)=>({id:e.id,before:previous.environment[i].value,after:e.value}));
   const transport=next.transport.map((e,i)=>({id:e.id,before:previous.transport[i].value,after:e.value})),placement=next.placement.map((e,i)=>({id:e.id,before:previous.placement[i].value,after:e.value}));
   const states=next.states.map((e,i)=>({id:e.id,before:previous.states[i].value,after:e.value}));
   const regions=next.regions.map((e,i)=>({id:e.id,before:previous.regions[i].value,after:e.value}));
   const defs=next.definitions.map((e,i)=>({id:e.id,before:previous.definitions[i].value,after:e.value}));
   // Each adapter preflights; reverse previously applied domains if a later one rejects.
   const rollback:(()=>void)[]=[];const reverse=<T,>(entries:EditReplacement<T>[])=>entries.map(e=>({id:e.id,before:e.after,after:e.before}));
   try{if(defs.length){applyDefinitionReplacements(defs);rollback.push(()=>applyDefinitionReplacements(reverse(defs)));}if(states.length){applyReplacements(states);rollback.push(()=>applyReplacements(reverse(states)));}if(regions.length){applyRegionReplacement(regions);rollback.push(()=>applyRegionReplacement(reverse(regions)));}if(transport.length){applyTransport(transport);rollback.push(()=>applyTransport(reverse(transport)));}if(placement.length){applyPlacement(placement);rollback.push(()=>applyPlacement(reverse(placement)));}if(environment.length){applyEnvironment(environment);rollback.push(()=>applyEnvironment(reverse(environment)));}if(raster.length){applyRasterReplacement(raster);rollback.push(()=>applyRasterReplacement(reverse(raster)));}}catch(error){for(const undo of rollback.reverse())undo();throw error;}
   checkpointMap=next;
  };
  if(edits.commit([{id:1,before,after}],apply)){refreshCheckpointRestored();}
 }
 function checkCheckpointSlice(raw:string,composite=false,tags=effectiveCountryTags()){
  if(sharedDraftFromPayload(raw)||contentDraftFromPayload(raw)||gfxDraftFromPayload(raw))return;
  if(traitCheckpoint(raw)||characterCheckpoint(raw,new Set(composite?tags:politicalTags),composite)||ideologyCheckpoint(raw)||checkpointNewCountries(raw)||checkpointCountryPlan(raw)||checkpointProvincePlan(raw))return;

  checkpointMapPlan(raw,tags);
 }
 async function prepareCheckpointSlice(raw:string,composite=false,tags=effectiveCountryTags()){
  if(sharedDraftFromPayload(raw)||contentDraftFromPayload(raw)||gfxDraftFromPayload(raw))return;
  const traitPlan=traitCheckpoint(raw);if(traitPlan){await loadCheckpointTraits(raw,traitPlan);return;}
  const characterPlan=characterCheckpoint(raw,new Set(composite?tags:politicalTags),composite);if(characterPlan){await loadCheckpointCharacters(raw,characterPlan);return;}
  const ideologyPlan=ideologyCheckpoint(raw);if(ideologyPlan){await loadCheckpointIdeologies(ideologyPlan,tags);return;}
  if(checkpointNewCountries(raw)||checkpointCountryPlan(raw))return;
  const identity=checkpointProvincePlan(raw);
  if(identity){const grid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);if(!canRestoreCheckpoint())throw Error('Session no longer clean');rasterGrid=grid;return;}
  const plan=checkpointMapPlan(raw,tags);
  if(plan.pixels.length){const grid=exactGrid(await environmentBytes('provinces'),b.width,b.height,b.provinces);if(!canRestoreCheckpoint())throw Error('Session no longer clean');planRasterRestore(plan.pixels,grid,rasterDraft,rasterLand,rasterAreas);rasterGrid=grid;}
  for(const record of plan.environment){const base=decodeEnvironment(await environmentBytes(record.layer),record.layer,b.width,b.height);if(!canRestoreCheckpoint())throw Error('Session no longer clean');environmentBases.set(record.layer,base);}
  planEnvironmentRestore(plan.environment,environmentBases,environmentDrafts);
 }
 const projectOpen=el<HTMLButtonElement>('v-open-project');projectOpen.hidden=!canEdit;mountCheckpointBrowser(projectOpen,{label:t,list:()=>invoke('list_project_checkpoints'),read:id=>invoke('read_project_checkpoint',{id}),readForRestore:async id=>{
  verifiedCheckpointRaw=undefined;
  const raw=await invoke<string>('read_project_checkpoint_for_restore',{id});
  if(!canRestoreCheckpoint())throw Error('Session no longer clean');
  const slices=compositeCheckpoint(raw);
  checkCompositeTopology(raw,slices);
  if(slices){const tags=checkpointCountryTags(raw,politicalTags);for(const slice of slices){checkCheckpointSlice(slice.raw,true,tags);await prepareCheckpointSlice(slice.raw,true,tags);}}else await prepareCheckpointSlice(raw);
  if(!canRestoreCheckpoint())throw Error('Session no longer clean');verifiedCheckpointRaw=raw;return raw;
 },canRestore:canRestoreCheckpoint,checkRestore:raw=>{const slices=compositeCheckpoint(raw);checkCompositeTopology(raw,slices);if(slices){const tags=checkpointCountryTags(raw,politicalTags);for(const slice of slices)checkCheckpointSlice(slice.raw,true,tags);}else checkCheckpointSlice(raw);},restore:restoreCheckpoint});
 const studioShell=mountStudioShell(t,layerSearchLabels);
 const mapTools=mountMapTools(layout,document.querySelector<HTMLElement>('.studio-map-toolbar')!,t,modeEl,key=>mapInspector.focusSection(key),()=>canEdit);mapInspector.connectTools(mapTools);
 languageEl.addEventListener('change',()=>{language=languageEl.value==='ko'?'ko':'en';try{localStorage.setItem('hoi4-atlas-language',language);}catch{/* unavailable */}document.documentElement.lang=language;translateStatic(language);for(const translate of domainTranslations)translate(language);studioShell.refreshLabels();mapInspector.refreshLabels();mapTools.refreshLabels();studioShell.invalidate(true);refreshAtlasTag();refreshEditButtons();sidebar.textContent=t(inspector.hidden?'Show inspector':'Hide inspector');for(const [i,o] of Array.from(metricEl.options).entries())o.textContent=t(metrics[i].label);for(const o of Array.from(sourceCategory.options))o.textContent=t(o.value||'All sources');refreshNames();refreshCount();syncOverlayControls();changeMode();sourceSummary();envMessage();});
 refreshCount();
 borders();visibility();fit();changeMode();perf.textContent='Initializing WebGL 2…';renderer.value='gpu';activateRenderer();void loadSources();
}
export function registerVanilla(){
 const input=document.getElementById('vanilla-file') as HTMLInputElement|null;
 const auto=document.getElementById('vanilla-default') as HTMLButtonElement|null;
 if(!input||!auto)return;
 let busy=false;
 const startup=document.getElementById('startup-language') as HTMLSelectElement|null;
 let startLanguage:Language='en';try{startLanguage=localStorage.getItem('hoi4-atlas-language')==='ko'?'ko':'en';}catch{/* unavailable */}
 const translateStartup=staticTranslator(document.body);translateStartup(startLanguage);document.documentElement.lang=startLanguage;
 if(startup){startup.value=startLanguage;startup.addEventListener('change',()=>{startLanguage=startup.value==='ko'?'ko':'en';try{localStorage.setItem('hoi4-atlas-language',startLanguage);}catch{/* unavailable */}translateStartup(startLanguage);document.documentElement.lang=startLanguage;});}
 const status=document.getElementById('status');
 const rootButton=document.getElementById('vanilla-root') as HTMLButtonElement|null;
 const rootLabel=document.getElementById('vanilla-path');
 let gameRoot:string|null=null;
 const showRoot=()=>{if(rootLabel){rootLabel.hidden=!isTauri();rootLabel.textContent=gameRoot??tr(startLanguage,'No game folder connected');}if(rootButton)rootButton.hidden=!isTauri();};
 startup?.addEventListener('change',showRoot);showRoot();
 if(isTauri())void invoke<string|null>('get_vanilla_root').then(path=>{if(!busy){gameRoot=path;showRoot();}}).catch(()=>{});
 async function open(read:()=>Promise<string|null>,message:string,local=false){
  if(busy)return;busy=true;auto!.disabled=true;input!.disabled=true;if(rootButton)rootButton.disabled=true;
  if(status)status.textContent=tr(startLanguage,message);
  try{const text=await read();if(text===null){if(status)status.textContent=tr(startLanguage,'Game folder selection cancelled');return;}const b=validate(JSON.parse(text));if(local&&b.blocked_pairs==null){try{b.blocked_pairs=await invoke<number[][]>('load_vanilla_adjacencies');validate(b);}catch(e){b.blocked_pairs=null;console.warn('Blocked province data not loaded',e);}}mount(b,local);}
  catch(e){if(status)status.textContent='Vanilla load failed: '+String(e);}
  finally{busy=false;auto!.disabled=false;input!.disabled=false;if(rootButton)rootButton.disabled=false;}
 }
 function loadGame(choose:boolean){
  if(!isTauri()){input!.click();return;}
  void open(async()=>{
   let selected:string|null=null;
   if(!choose){try{selected=await invoke<string|null>('get_vanilla_root');}catch{/* invalid settings: ask for a folder */}}
   if(!selected)selected=await invoke<string|null>('select_vanilla_root');
   if(!selected)return null;
   gameRoot=selected;showRoot();
   const raw=await invoke<ArrayBuffer|number[]>('load_default_vanilla');
   const bytes=raw instanceof ArrayBuffer?new Uint8Array(raw):Uint8Array.from(raw);
   if(bytes.byteLength>200*1024*1024)throw Error('Bundle exceeds 200 MiB');
   return new TextDecoder().decode(bytes);
  },'Loading local vanilla map; generating cache if missing…',true);
 }
 auto.addEventListener('click',()=>loadGame(false));
 rootButton?.addEventListener('click',()=>loadGame(true));
 input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(!file)return;void open(async()=>{if(file.size>200*1024*1024)throw Error('Bundle exceeds 200 MiB');return file.text();},'Loading vanilla bundle…');});
}
