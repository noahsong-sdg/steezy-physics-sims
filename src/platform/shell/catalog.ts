/** Public study routes, shared by the collection, header, and HTML build. */
const studyCatalog = [
  { id: 'centrifuge', label: 'Plasma Centrifuge', short: 'Centrifuge', href: '/marathon.html',
    collectionLabel: 'Marathon Plasma Centrifuge', image: '/renders/centrifuge.webp', workInProgress: false,
    template:'src/studies/marathon/page.html', routes:['marathon'],
    documentation:{title:'Marathon Centrifuge',text:'Follow electrical drive, plasma rotation, and isotope separation.',reading:[['/plasma-modeling.html','Plasma modeling'],['/start.html','Start the tutorial'],['/guide.html','Rotation and separation'],['/tutorial-03.html','Heat and energy'],['/tutorial-04.html','Collection']]} },
  { id: 'source', label: 'Beam-Driven Fusion', short: 'Beam Fusion', href: '/beam-fusion.html',
    collectionLabel: 'IPR 14-MeV D–T Accelerator', image: '/renders/beam-target.webp', workInProgress: false,
    template:'src/studies/beam-fusion/page.html', routes:['beam-fusion'],
    documentation:{title:'Beam-Driven Fusion (IPR 14-MeV Accelerator)',text:'Explore all 18 subsystems of a commissioned 300 kV D–T neutron generator: isolation transformers, Cockcroft–Walton HVPS, 7-insulator HV deck, 2.45 GHz ECRIS, 90° mass separator, NEC column, and rotating TiT target.',reading:[['/beam-fusion.html','3D engineering workbench'],['/tutorial-07.html','Target physics primer']]} },
  { id: 'smes', label: 'SMES', href: '/smes.html',
    collectionLabel: 'SMES', image: '/smes/hero_top.jpg', workInProgress: false,
    template:'src/studies/smes/page.html', routes:['smes'],
    documentation:{title:'SMES Storage',text:'Explore magnetic energy storage, coil mechanics, and quench dynamics.',reading:[['/smes.html','3D workbench'],['/smes.html#gallery','Magnet designs gallery'],['/smes.html#win-1','Economic possibilities'],['/smes.html#course','SMES course'],['/smes.html#reference','Reference & case studies']]} },
  { id: 'xlight', label: 'xLight EUV FEL', short: 'xLight', href: '/xlight.html',
    collectionLabel: 'xLight EUV FEL', image: '/renders/xlight.svg', workInProgress: false,
    template:'src/studies/xlight/page.html', routes:['xlight'],
    documentation:{title:'xLight EUV FEL',text:'Compare a central CW superconducting ERL EUV-FEL against standalone Sn-LPP sources across FEL gain, cryogenics, cryo-Si mirrors, and 15-year fab TCO.',reading:[['/xlight.html#explorer','Fab TCO & SPOF explorer'],['/xlight.html#optics','ERL architecture & cryo-Si mirrors'],['/xlight.html#sweep','Canonical scanner sweeps'],['/xlight.html#scope','Scope, equations & verification (X1–X8)']]} },
  { id: 'antares', label: 'Antares', href: '/antares.html',
    collectionLabel: 'Antares Microreactor', image: '/renders/antares.png', workInProgress: true,
    template:'src/studies/antares/page.html', routes:['antares', 'antares-reactor', 'antares-materials', 'antares-accelerator'],
    documentation:{title:'Antares',text:'Study reactor physics, materials, and accelerator engineering.',reading:[['/antares-reactor.html','Reactor'],['/antares-materials.html','Materials'],['/antares-accelerator.html','Accelerator']]} },
] as const;

export type StudyId = typeof studyCatalog[number]['id'];
export interface Study {
  id: StudyId;
  label: string;
  href: string;
  short?: string;
  collectionLabel: string;
  image: string;
  workInProgress: boolean;
  template: string | null;
  routes: readonly string[];
  documentation: {title:string;text:string;reading:readonly (readonly [string,string])[]};
}
export const STUDY_CATALOG: readonly Study[] = studyCatalog;
export const STUDIES = Object.fromEntries<Study>(STUDY_CATALOG.map(study => [study.id, study])) as Record<StudyId, Study>;

export const WHY_PAGE = { label: 'why this project?', href: '/why.html' } as const;
export const ATOM_TABS = [
  { id: 'gallery', label: 'Collection', href: '/' },
  { id: 'docs', label: 'Docs', href: '/learn.html' },
] as const;

/** Public URLs stay stable; templates live beside their owning study. */
export const TEMPLATE_ROUTES = [
  {name:'index',source:'src/studies/gallery/page.html'},
  {name:'why',source:'src/studies/why/page.html'},
  {name:'marathon-course',source:'src/studies/marathon/course/page.html'},
  ...STUDY_CATALOG.flatMap(({template,routes})=>template===null?[]:
    routes.map(name=>({name,source:template}))),
];
