export async function readResponseBytes(response:Response,maximum:number):Promise<Uint8Array>{
 if(!Number.isSafeInteger(maximum)||maximum<1||maximum>20*1024*1024)throw new Error('invalid-limit');
 if(Number(response.headers.get('content-length'))>maximum)throw new Error('oversize');
 if(!response.body)return new Uint8Array(0);
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{for(;;){const result=await reader.read();if(result.done)break;length+=result.value.byteLength;if(length>maximum){void reader.cancel().catch(()=>{});throw new Error('oversize');}chunks.push(result.value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
