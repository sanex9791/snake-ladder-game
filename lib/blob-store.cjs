'use strict';
// Private Vercel Blob; no process-memory state. ETag compare-and-swap prevents duplicate turns.
const pathFor=code=>'rooms/'+code+'.json';
function createBlobStore(sdk){
  const {get,put,BlobPreconditionFailedError,BlobAlreadyExistsError}=sdk;
  const conflict=error=>(BlobPreconditionFailedError&&error instanceof BlobPreconditionFailedError)||(BlobAlreadyExistsError&&error instanceof BlobAlreadyExistsError)||['BlobPreconditionFailedError','BlobAlreadyExistsError'].includes(error?.name);
  const options={access:'private',addRandomSuffix:false,contentType:'application/json',cacheControlMaxAge:60,ttlDays:1};
  return {
    async read(code){
      const result=await get(pathFor(code),{access:'private',useCache:false});
      if(!result||result.statusCode===404)return null;
      if(result.statusCode!==200||!result.stream||!result.blob?.etag)throw Error('Unexpected blob read result');
      return {room:await new Response(result.stream).json(),etag:result.blob.etag};
    },
    async create(code,room){
      try{await put(pathFor(code),JSON.stringify(room),{...options,allowOverwrite:false});return true;}
      catch(error){if(conflict(error))return false;throw error;}
    },
    async cas(code,etag,room){
      try{await put(pathFor(code),JSON.stringify(room),{...options,allowOverwrite:true,ifMatch:etag});return true;}
      catch(error){if(conflict(error))return false;throw error;}
    }
  };
}
module.exports={createBlobStore};
