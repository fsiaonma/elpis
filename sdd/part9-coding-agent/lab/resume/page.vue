<script setup>
import {ref} from 'vue'
import curl from '$elpisCurl'
const file=ref(), profile=ref(), question=ref('适合什么岗位？'), answer=ref(''), message=ref(''), busy=ref(false)
async function send(chat) {
  if (busy.value) return
  busy.value=true; answer.value=''; message.value=''
  try {
    if(!chat){
      profile.value=null
      if(!file.value || file.value.size>8192) {message.value='请选择 8 KB 以内的文本文件';return}
    }
    const response=await curl({method:'post',url:chat?'/api/ai/agent/run':'/api/resumes',
      data:chat?{agent:'reader',input:{id:profile.value.id,question:question.value}}:{text:await file.value.text()}})
    if(!response.success){message.value=response.message;return}
    if(chat) answer.value=response.data.output
    else profile.value=response.data
  } finally {busy.value=false}
}
</script>
<template>
  <main>
    <small>HIRING / 离线模型</small>
    <h1>简历匹配</h1>
    <p>仅上传合成文本。第一行写姓名，之后每行一项技能，可选 Vue、Python、TypeScript。</p>
    <form @submit.prevent="send(false)">
      <label>文本简历<input type="file" accept=".txt" @change="file=$event.target.files[0]"></label>
      <button :disabled="busy">上传并匹配</button>
    </form>
    <article v-if="profile">
      <h2>{{profile.name}} · {{profile.role}}</h2>
      <p>{{profile.skills.join('、')}}</p>
      <form @submit.prevent="send(true)">
        <label>问题<input v-model="question" required maxlength="80"></label><button :disabled="busy">发送</button>
      </form>
      <p aria-live="polite">{{answer}}</p>
    </article>
    <p role="status">{{message}}</p>
  </main>
</template>
