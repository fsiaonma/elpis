<script setup>
import {ref} from 'vue'
import curl from '$elpisCurl'
const role=ref('前端'), result=ref(''),busy=ref(false)
async function recommend(){
  if(busy.value) return
  busy.value=true;result.value=''
  try{
    const res=await curl({method:'post',url:'/api/recommendations',data:{role:role.value}})
    result.value=res.success?'推荐名单：'+(res.data.map(p=>p.name).join('、') || '暂无'):res.message
  } finally {busy.value=false}
}
</script>
<template>
  <form @submit.prevent="recommend">
    <label>目标岗位<select v-model="role" :disabled="busy" @change="result=''"><option>前端</option><option>数据</option></select></label>
    <button :disabled="busy">推荐候选人</button>
  </form>
  <p aria-live="polite">{{result}}</p>
</template>
