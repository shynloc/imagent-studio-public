import {describe,it,expect} from "vitest";
import {summaryOf,swatchesOf,keysOf,termsOf} from "./report-reading";
import {authorSchema,dossierSchema,exportDossier,dimensions,type Dossier} from "./taste";
const p:Dossier={version:1,total:1,examined:1,pictures:0,mode:"text",model:"fixture",completedAt:"2026-12-02T00:00:00Z",
  taste:{colors:[],design:[],visual:[],cautions:[],aesthetics:[],brief:"留白"},paletteFacts:{works:1,counts:{蓝:1}}};
describe("reader edition compatibility",()=>{
  it("has a bounded overview even in empty and verbose legacy editions; does not invent sampled RGB",()=>{
    for(const text of ["","很长的描述".repeat(60)]){const old={...p,taste:{...p.taste,colors:[text],visual:[text],design:[text]}};
      expect(Array.from(summaryOf(old)).length).toBeGreaterThanOrEqual(200);expect(Array.from(summaryOf(old)).length).toBeLessThanOrEqual(300);
      Object.keys(dimensions).forEach(k=>expect(keysOf(old,k as keyof typeof dimensions).length).toBeGreaterThanOrEqual(3));}
    expect(swatchesOf(p)[0].sampled).toBe(false);
    const sampled={...p,paletteFacts:{...p.paletteFacts!,samples:{蓝:"#253FC2"}}};
    expect(swatchesOf(sampled)[0]).toMatchObject({sampled:true,rgb:"RGB(37, 63, 194)"});
    expect(termsOf(p).map(x=>x.name)).toEqual(["留白"]);expect(exportDossier(sampled,"md")).toContain("RGB(37, 63, 194)");
  });
  it("rejects non-HTTPS links and active or remote avatar URLs in imports",()=>{
    for(const url of ["javascript:alert(1)","http://example.test","https://a:b@example.test/"]){
      expect(authorSchema.safeParse({name:"A",avatar:null,links:[{label:"A",url}]}).success).toBe(false);}
    expect(dossierSchema.safeParse({...p,author:{name:"A",avatar:"https://example.test/track",links:[]}}).success).toBe(false);
  });
});
