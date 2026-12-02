export async function bentoJson<T>(url:string, options:RequestInit={}) {
  const res=await fetch(url,{cache:"no-store",...options});
  const body=await res.json();
  if(!res.ok) throw new Error(res.status===401?"请先登录，再打开你的私人灵感馆。":body.error?.message || "请求失败，请稍后再试。");
  return body as {data:T;meta?:{nextCursor?:string|null}};
}
