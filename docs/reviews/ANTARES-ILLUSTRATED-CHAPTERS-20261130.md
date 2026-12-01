# Antares illustrated chapters

## Problem and cause

The first prose revision added paragraphs above the existing worksheets. The reading, equation definitions, component exercises, and plant exercises still competed for attention. Plots had no numbered captions that connected their quantities to the argument.

In simple terms, readers received more information without a clear order for using it.

## Fix and choice

Each reactor and accelerator topic now starts with a physical problem. It explains the mechanism and equation, works through two cases, introduces the experiment, and discusses the engineering choice. The worked reactor cases use the existing calculation functions. The chapter states assumed inputs and distinguishes generic models from company specifications.

Numbered figures identify the model and plots. Captions explain the axes, current point, interpretation, and limits. Component selection updates the chapter and plot caption together. Accelerator captions also follow charge state. Figure references link to the actual views.

The materials chapter follows coating function, atomic motion, measured reservoir power, spatial gradients, conductivity, and temperature margin. An explicit SI example separates arithmetic from qualification. The existing recorded data, failed screens, estimates, and engineering controls remain available.

Additional component practice, system playback, and static vacancy study use native disclosures. Essential explanations and worked examples remain visible. Direct links open an enclosing disclosure before scrolling. Phone layouts show the reading context first; desktop layouts retain the adjacent model, plot, and text panels.

This change uses the existing selection and calculation paths. It moves control nodes rather than copying them, which preserves their listeners and state. A second simulator or duplicate control set would require state synchronization and could show inconsistent values. The current calculation remains beside the plot; full definitions now live in the chapter.

## Review boundaries

No scientific solver, dataset, property value, qualification threshold, or persisted data changes. No migration is required. Chapter markup uses local source strings; this change adds no user-controlled HTML. The existing equation dialog retains escaped labels and native keyboard behavior.

The review covers component changes, retained cases, charge state, model selection, figure captions, optional practice, and fragment links. Existing failure states and material evidence remain separate from the teaching examples. Readability still needs feedback from new readers; passing interaction checks cannot establish learning effectiveness.

## Verification

Focused unit checks cover chapter sequence, worked-case domains and units, equations, routes, and workspace structure. Browser checks cover figure synchronization, derivations, selection changes, optional sections, and direct links. Existing process, playback, and vacancy checks use the new disclosures. Required typechecks, lint, build, site, asset, and glTF checks remain release gates. CI must qualify the exact committed artifact before publication; production checks then compare served files and exercise the public pages.
