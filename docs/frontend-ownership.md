# Frontend app ownership

Generated from `frontend/src/adapters/installers.js` — do not edit by hand.
Re-sync after any installer change: `node scripts/emit-ownership-index.mjs`.
The full member table is on demand: `node scripts/emit-ownership-index.mjs --full`.

- Declared members: **918** (644 enumerable, 274 hidden)
- Installers: **24**
- Card partials: **26**
- Installers reading another installer's key: **17 of 24**
- Cross-owner keys declared in `SHARED`: **56**

## Installers

| installer | modules | members | card partials | foreign reads |
|---|---|---|---|---|
| `wall` | `frontend/src/adapters/wall.js` | 7 | 2 | 3 |
| `drawer` | `frontend/src/adapters/drawer.js` | 10 | 2 | 2 |
| `fieldActions` | `frontend/src/adapters/fieldActions.js` | 33 | 4 | 5 |
| `proseValidation` | `frontend/src/adapters/proseValidation.js`, `frontend/src/markdown/validate.js` | 1 | 1 | 2 |
| `tableConfigs` | `frontend/src/adapters/tableConfigs.js` | 4 | 0 | 0 |
| `draftEditor` | `frontend/src/adapters/draftEditor.js` | 79 | 0 | 0 |
| `unitActions` | `frontend/src/adapters/unitActions.js` | 7 | 0 | 0 |
| `snapshot` | `frontend/src/store/snapshot.js` | 7 | 0 | 0 |
| `libraryUi` | `frontend/src/adapters/libraryUi.js`, `frontend/src/adapters/libraryFields.js`, `frontend/src/adapters/libraryListEditor.js`, `frontend/src/adapters/libraryComposition.js` | 79 | 0 | 0 |
| `yeast` | `frontend/src/adapters/cards/yeast.js` | 51 | 2 | 0 |
| `styleDeclaration` | `frontend/src/adapters/cards/style/declaration.js` | 7 | 1 | 3 |
| `styleNavigator` | `frontend/src/adapters/cards/style/navigator.js` | 28 | 1 | 6 |
| `styleTargets` | `frontend/src/adapters/cards/style/targets.js`, `frontend/src/adapters/cards/style/styleTargetGetters.js`, `frontend/src/adapters/cards/style/targetFields.js` | 50 | 1 | 11 |
| `styleConformance` | `frontend/src/adapters/cards/style/conformance.js` | 4 | 1 | 3 |
| `hop` | `frontend/src/adapters/cards/hops.js`, `frontend/src/adapters/cards/hopGetters.js`, `frontend/src/adapters/cards/hopsCoolingCurve.js`, `frontend/src/adapters/cards/hopsStrategy.js`, `frontend/src/adapters/cards/hopAllocation.js`, `frontend/src/adapters/cards/hopEditorFields.js`, `frontend/src/adapters/cards/catalogDraft.js`, `frontend/src/adapters/cards/catalogDraftGetters.js` | 176 | 5 | 20 |
| `proseFields` | `frontend/src/adapters/cards/proseFields.js` | 9 | 1 | 2 |
| `lateAdditions` | `frontend/src/adapters/cards/late-additions.js`, `frontend/src/adapters/cards/lateAdditionGetters.js`, `frontend/src/adapters/cards/catalogDraft.js`, `frontend/src/adapters/cards/catalogDraftGetters.js` | 68 | 2 | 23 |
| `traceMalts` | `frontend/src/adapters/cards/trace-malts.js`, `frontend/src/adapters/cards/traceEditor.js`, `frontend/src/adapters/cards/catalogDraft.js`, `frontend/src/adapters/cards/catalogDraftGetters.js` | 52 | 2 | 21 |
| `malt` | `frontend/src/adapters/cards/malt.js`, `frontend/src/adapters/cards/catalogDraft.js`, `frontend/src/adapters/cards/catalogDraftGetters.js` | 59 | 2 | 19 |
| `mash` | `frontend/src/adapters/cards/mash.js`, `frontend/src/adapters/cards/mashGetters.js` | 53 | 2 | 4 |
| `brewDay` | `frontend/src/adapters/cards/brew-day.js` | 15 | 1 | 1 |
| `dryHops` | `frontend/src/adapters/cards/dry-hops.js`, `frontend/src/adapters/cards/catalogDraft.js`, `frontend/src/adapters/cards/catalogDraftGetters.js` | 89 | 2 | 14 |
| `water` | `frontend/src/adapters/cards/water.js`, `frontend/src/adapters/cards/waterCardActions.js` | 28 | 2 | 6 |
| `modalFocus` | `frontend/src/adapters/modalFocus.js` | 2 | 0 | 0 |

## Cross-owner reads

| key | owner | readers | reason |
|---|---|---|---|
| `activeScaleTarget` | `styleTargets` | `styleNavigator` | the style navigator reads the target selection the target card owns |
| `addDraftRow` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `billMassCustomized` | `malt` | `lateAdditions` | the sugar section repeats the bill mass control owned by the major-grist card |
| `billMassUnit` | `malt` | `lateAdditions` | the sugar section repeats the bill mass control owned by the major-grist card |
| `boilHopTableConfig` | `tableConfigs` | `hop` | the hops partial binds the shared boil-hop table config |
| `clearInputDraft` | `fieldActions` | `styleTargets`, `water` | shared text-input draft: every card edits a field through the one input map |
| `closeDraft` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `colorDisplay` | `draftEditor` | `malt`, `traceMalts` | the malt editors reuse the draft editor's colour and field helpers |
| `colorUnit` | `draftEditor` | `malt`, `traceMalts` | the malt editors reuse the draft editor's colour and field helpers |
| `commitField` | `fieldActions` | `water` | shared field verbs: the card partials bind the one editing surface |
| `commitNumberInput` | `fieldActions` | `lateAdditions`, `mash` | shared field verbs: the card partials bind the one editing surface |
| `dismissDraftDiscard` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `draftColumns` | `draftEditor` | `lateAdditions` | the sugar totals read the resolved-mass column the draft grid builds |
| `draftDirty` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `draftDiscardOpen` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `draftDrawer` | `draftEditor` | `hop`, `malt`, `traceMalts`, `dryHops` | the shared catalog search pane binds the drawer phase the draft editor owns |
| `draftMassDisplay` | `draftEditor` | `lateAdditions`, `traceMalts` | the catalog editors bind the shared draft grid |
| `draftNodeId` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog editors bind the shared draft grid |
| `draftOpen` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog editors bind the shared draft grid |
| `draftRows` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog editors bind the shared draft grid |
| `edit` | `fieldActions` | `hop`, `lateAdditions`, `water`, `wall` | shared field verbs: the card partials bind the one editing surface |
| `editNumberInput` | `fieldActions` | `lateAdditions`, `mash` | shared field verbs: the card partials bind the one editing surface |
| `gristTableConfig` | `tableConfigs` | `malt`, `traceMalts` | the fermentables partial binds the shared grain-bill table config |
| `hopStrategy` | `hop` | `proseFields`, `proseValidation`, `drawer` | the Notes drawer edits the hop card's strategy prose |
| `hopStrategyFields` | `hop` | `proseFields`, `proseValidation`, `drawer` | the Notes drawer renders the hop card's strategy field |
| `inputDraft` | `fieldActions` | `lateAdditions`, `mash`, `styleConformance`, `styleDeclaration`, `styleNavigator`, `styleTargets`, `water`, `wall` | shared text-input draft: every card edits a field through the one input map |
| `inputKey` | `fieldActions` | `lateAdditions`, `mash`, `styleConformance`, `styleDeclaration`, `styleNavigator`, `styleTargets`, `water`, `wall` | shared text-input draft: every card edits a field through the one input map |
| `maltCategories` | `malt` | `traceMalts` | the trace-malt editor lists the malt card's categories |
| `normalizeHopMassPool` | `fieldActions` | `hop` | the hop card re-normalizes the one-pool mass shares after an edit; the rule lives with the authoring normalizers |
| `openDraft` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `openLibrary` | `libraryUi` | `hop` | the whirlpool picker links to the cooling-curve library tab |
| `patchDraftRow` | `draftEditor` | `hop`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `proseIssues` | `proseValidation` | `fieldActions`, `brewDay` | the drawer, hop, discussion, fermentation-strategy, process-note, and brew-day surfaces bind the shared markdown validator |
| `removeDraftRow` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `resetField` | `fieldActions` | `styleTargets` | shared field verbs: the card partials bind the one editing surface |
| `resetScaleTarget` | `styleTargets` | `styleNavigator` | the style navigator reads the target selection the target card owns |
| `saveDraft` | `draftEditor` | `hop`, `lateAdditions`, `malt`, `traceMalts`, `dryHops` | the catalog draft mixin delegates to the shared draft editor lifecycle |
| `scalePin` | `styleTargets` | `lateAdditions`, `styleNavigator` | the late-addition card reads the scale pin to preview its dose |
| `scalePinLabel` | `styleTargets` | `lateAdditions` | the late-addition card reads the scale pin to preview its dose |
| `selectWaterTarget` | `water` | `fieldActions` | the generic card shell renders the water target selector |
| `setColorField` | `draftEditor` | `malt`, `traceMalts` | the malt editors reuse the draft editor's colour and field helpers |
| `setFieldUnit` | `unitActions` | `hop`, `malt`, `traceMalts`, `dryHops` | unit toggling is shared between the concept badges and the generic card shell |
| `setHopAllocationMode` | `fieldActions` | `styleDeclaration`, `styleNavigator`, `styleConformance`, `styleTargets` | the targets band select drives the hop allocation root |
| `setInputDraft` | `fieldActions` | `styleTargets`, `water` | shared text-input draft: every card edits a field through the one input map |
| `setMaltField` | `draftEditor` | `hop`, `malt`, `traceMalts` | the malt editors reuse the draft editor's colour and field helpers |
| `styleAbvTouched` | `styleNavigator` | `styleTargets` | the style target card mirrors the navigator's touched flag |
| `styleGravityDisplay` | `styleNavigator` | `styleTargets` | the pin input and its readouts print the gravity unit the navigator's plot uses |
| `styleTargetInfo` | `styleNavigator` | `styleTargets` | the style target card mirrors the navigator's target readout |
| `syncScalePreviewState` | `lateAdditions` | `styleTargets` | the style card drives the late-addition scale preview; Phase 3 extracts it |
| `toggleBillMassUnit` | `malt` | `lateAdditions` | the sugar section repeats the bill mass control owned by the major-grist card |
| `toggleFieldUnit` | `unitActions` | `fieldActions` | unit toggling is shared between the hop card and the generic card shell |
| `traceMaltTableConfig` | `tableConfigs` | `malt`, `traceMalts` | the fermentables partial binds the shared trace-malt table config |
| `updateStylePreview` | `styleNavigator` | `styleTargets` | a pin or target edit refreshes the navigator's cached plot model |
| `waterTargetOptions` | `water` | `fieldActions` | the generic card shell renders the water target selector |
| `waterTargetSelection` | `water` | `fieldActions` | the generic card shell renders the water target selector |
| `whirlpoolHopTableConfig` | `tableConfigs` | `hop` | the hops partial binds the shared whirlpool-hop table config |
