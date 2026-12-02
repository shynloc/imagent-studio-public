import type { AtlasWork } from "@/modules/bento/types";

// Original vector studies, intentionally separate from every user's library.
// Shared coordinates give the inspector and lenses the same crop; no hotlinks.
const ink = [
  ["日轮与远山","sun",["套色版画","落日","山形"],["#EBBD84","#B96449","#354F50"],'<circle cx="129" cy="45" r="29" fill="#f7d991"/><path d="M0 92 49 55l49 35 39-30 43 34v34H0" fill="#a95943"/><path d="m0 92 38-24 53 37 33-18 56 19v22H0" fill="#334e4e"/>'],
  ["潮汐观测","tide",["套色版画","海岸","留白"],["#CFD8BE","#588685","#213E48"],'<circle cx="43" cy="35" r="18" fill="#eabd81"/><path d="M0 65q36-19 80-2t100-3v68H0" fill="#588685"/><path d="M0 80q38-16 85 0t95-4v52H0" fill="#284955"/><path d="M8 95q40-10 74 0m18 8q38 10 70-1" fill="none" stroke="#9bbdb0" stroke-width="2"/>'],
  ["玻璃房的午后","glass",["套色版画","植物","留白"],["#DCC8A2","#789080","#455D52"],'<path d="M27 105V49l63-30 62 30v56z" fill="#a8b29b" stroke="#435f55" stroke-width="3"/><path d="M32 47h115M89 20v85M59 36v69m64-70v70M27 72h125" fill="none" stroke="#516e62" stroke-width="2"/><g fill="#3d6152"><ellipse cx="72" cy="79" rx="10" ry="22" transform="rotate(-31 72 79)"/><ellipse cx="91" cy="75" rx="9" ry="20" transform="rotate(38 91 75)"/></g>'],
  ["海岬灯塔","cape",["套色版画","海岸","落日"],["#E2B490","#A85846","#364B56"],'<circle cx="52" cy="48" r="26" fill="#edcc82"/><path d="M0 86h180v42H0" fill="#698588"/><path d="M79 112q40-38 101-35v51H47" fill="#394e55"/><path d="m114 87 5-46h10l5 44z" fill="#f1dfb7"/><path d="m117 62 1-9h12l1 9zM115 40l9-10 9 10z" fill="#a35241"/>'],
  ["月下山径","lunar",["套色版画","山形","夜色"],["#889E9D","#425F69","#263D49"],'<circle cx="110" cy="33" r="19" fill="#eddbad"/><path d="m0 92 46-50 44 38 39-29 51 34v43H0" fill="#486872"/><path d="m0 89 40-19 45 24 34-13 61 20v27H0" fill="#293f4c"/><path d="M117 87q-38 5-23 15t-37 24" fill="none" stroke="#c4b38a" stroke-width="4"/>'],
  ["静物与枝叶","still",["套色版画","植物","留白"],["#E9D8AF","#A5684F","#557063"],'<path d="M0 92h180v36H0" fill="#beae86"/><path d="M67 70h31q18 40-15 40T67 70" fill="#aa674c"/><path d="M83 73q-4-28 20-54m-21 45L61 42" fill="none" stroke="#465d4d" stroke-width="3"/><g fill="#59745e"><ellipse cx="100" cy="33" rx="18" ry="7" transform="rotate(-32 100 33)"/><ellipse cx="69" cy="46" rx="16" ry="6" transform="rotate(32 69 46)"/></g>'],
] as const;

export const specimens: AtlasWork[] = ink.map(([title,id,labels,palette,shapes]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 128"><defs><pattern id="h" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 1h2" stroke="#2e3329" stroke-opacity=".10" stroke-width=".6"/></pattern></defs><path fill="${palette[0]}" d="M0 0h180v128H0z"/>${shapes}<path fill="url(#h)" d="M0 0h180v128H0z"/></svg>`;
  return { title, id, labels:[...labels], palette:[...palette], thumbnail:"data:image/svg+xml,"+encodeURIComponent(svg) };
});
export const specimenGroups = [...new Set(specimens.flatMap(w=>w.labels))].map(name=>({
  name,count:specimens.filter(w=>w.labels.includes(name)).length,
})).sort((a,b)=>b.count-a.count);
