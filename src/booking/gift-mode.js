export function giftCheckoutEnabled(mode,hostname){
  const local=['localhost','127.0.0.1','[::1]'].includes(hostname);
  return mode==='live'||mode==='test'||(local&&mode==='demo');
}
