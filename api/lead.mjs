// Vercel Node.js Web Handler. No third-party packages or hard-coded lead destinations.
const FORM_FIELDS = {
  'faceless-contact': {required: ['first_name','last_name','email','phone','business','message'], optional: ['website']},
  'faceless-offer': {required: ['name','phone','email'], optional: []}
};
const MAX_REQUEST = 4300000, MAX_PHOTOS = 4000000;
const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|heic|heif|avif|bmp|tiff)$/i;
const responseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function result(request, status, message) {
  const json = (request.headers.get('accept') || '').includes('application/json');
  if (json) return Response.json({ok: status === 200, message}, {status, headers:responseHeaders});
  if (status === 200) return new Response(null,{status:303,headers:{...responseHeaders,Location:'/thanks'}});
  return new Response(message+' Return to the site to try again.',{status,headers: {...responseHeaders,'Content-Type':'text/plain; charset=utf-8'}});
}
export async function POST(request) {
  const fail = (status, message) => result(request,status,message);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail(403,'Request not allowed.');
  if (Number(request.headers.get('content-length') || 0) > MAX_REQUEST) return fail(413,'Submission exceeds the upload limit.');
  const configured = process.env.LEAD_WEBHOOK_URL;
  let target;
  try {
    target = new URL(configured);
    if (target.protocol !== 'https:' || target.username || target.password) throw Error('Invalid destination');
  } catch (_) {
    return fail(503,'The form is temporarily unavailable. Please try again later.');
  }
  let source;
  try { source = await request.formData(); } catch (_) { return fail(400,'Invalid form submission.'); }
  const honeypot = source.get('bot-field');
  if (honeypot && (typeof honeypot !== 'string' || honeypot.trim())) return fail(400,'Invalid form submission.');
  const formName = source.get('form-name');
  if (typeof formName !== 'string' || !Object.hasOwn(FORM_FIELDS,formName)) return fail(400,'Invalid form.');
  const schema = FORM_FIELDS[formName], clean = new FormData();
  clean.append('form-name',formName);
  for (const field of [...schema.required,...schema.optional]) {
    const raw = source.get(field);
    if (raw !== null && typeof raw !== 'string') return fail(400,'Invalid form field.');
    const value = (raw || '').trim();
    if (schema.required.includes(field) && !value) return fail(400,'Please fill in all required fields.');
    if (value.length > (field === 'message' ? 5000 : 500)) return fail(400,'One of the fields is too long.');
    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return fail(400,'Please enter a valid email.');
    if (value || schema.required.includes(field)) clean.append(field,value);
  }
  let photoBytes = 0;
  if (formName === 'faceless-contact') {
    for (let i=1;i<=8;i++) {
      const field = 'photo_'+i;
      const photo = source.get(field);
      if (photo === null || (typeof photo !== 'string' && !photo.size)) continue;
      if (typeof photo === 'string' || !IMAGE_TYPES.test(photo.type)) return fail(400,'Please upload JPG, PNG or other supported image files.');
      photoBytes += photo.size;
      if (photoBytes > MAX_PHOTOS) return fail(413,'Please keep photos below 4 MB in total.');
      const filename = (photo.name || ('photo-'+i)).replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120) || ('photo-'+i);
      clean.append(field,photo,filename);
    }
  }
  clean.append('submitted_at',new Date().toISOString());
  clean.append('source','facelessmedia.ai');
  const headers = {};
  if (process.env.LEAD_WEBHOOK_SECRET) headers.Authorization='Bearer '+process.env.LEAD_WEBHOOK_SECRET;
  try {
    const delivered = await fetch(target, {method:'POST',body:clean,headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!delivered.ok) return fail(502,'We could not confirm receipt. Please try again later.');
    return result(request,200,'Message received.');
  } catch (_) { return fail(502,'We could not confirm receipt. Please try again later.'); }
}
