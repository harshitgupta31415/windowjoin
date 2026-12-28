import {execute} from './operation.mjs'
self.onmessage=async({data})=>{
  try{
    const result=await execute(data)
    self.postMessage({result})
  }catch(error){
    self.postMessage({error:error.message||'Unable to process the input.'})
  }
}
