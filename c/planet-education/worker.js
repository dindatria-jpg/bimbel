const hostedIdentity = request => {
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  return id && email ? {id,email:email.trim().toLowerCase()} : null;
};
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return asset(url.pathname,request.method);
    const db=env.DB;
    const store={
      read:()=>db.prepare(stateSelect).first(),
      async write(revision,payload,receipt,records) {
        const statements=[
          db.prepare(parentUpsert).bind(records.parents,revision),
          db.prepare(studentUpsert).bind(records.students,revision)
        ];
        if(receipt) statements.push(db.prepare('INSERT INTO planet_proof (id,payload) SELECT ?, ? FROM planet_state WHERE id = 1 AND revision = ?').bind(receipt.id,receipt.payload,revision));
        statements.push(db.prepare('UPDATE planet_state SET revision = revision + 1, payload = ? WHERE id = 1 AND revision = ?').bind(payload,revision));
        const results=await db.batch(statements);
        return results.at(-1).meta.changes===1;
      },
      readProof:async id=>(await db.prepare('SELECT payload FROM planet_proof WHERE id = ?').bind(id).first())?.payload
    };
    return api(request,store,{dataKey:env.DATA_KEY,setupKey:env.SETUP_KEY,identity:hostedIdentity,mode:'hosted',login:'/signin-with-chatgpt?return_to=%2Fpanel',logout:'/signout-with-chatgpt?return_to=%2F'});
  }
};
