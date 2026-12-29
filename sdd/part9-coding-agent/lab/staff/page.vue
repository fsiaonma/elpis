<script setup>
import {ref,onMounted} from 'vue'
import curl from '$elpisCurl'
const state=ref({teams:[],people:[]}), alert=ref(''), busy=ref(false)
const name=ref(''), department=ref('研发'), team=ref(''), editing=ref(null)
async function request(op, fields={}) {
  if(busy.value) return
  busy.value=true
  try {
    const response=await curl({method:op?'post':'get',url:'/api/staff',data:op?{op,...fields}:{}})
    if(!response.success) {alert.value=response.message;return}
    state.value=response.data
    alert.value=op?'已更新':''
    if(!state.value.teams.includes(department.value)) department.value=state.value.teams[0] || ''
    name.value=team.value='';editing.value=null
  } finally {busy.value=false}
}
function edit(p){name.value=p.name;department.value=p.department;editing.value=p.id}
onMounted(()=>request())
</script>
<template>
  <main>
    <small>PEOPLE / 本机示例</small>
    <h1>员工目录</h1>
    <form @submit.prevent="request('team',{department:team})">
      <label>部门名称<input v-model="team" required maxlength="20"></label><button :disabled="busy">新增部门</button>
    </form>
    <div class="actions"><button v-for="t in state.teams" :key="t" class="secondary" :aria-label="'移除 '+t" @click="request('removeTeam',{department:t})">{{t}} ×</button></div>
    <form @submit.prevent="request(editing?'edit':'add',{name,department,id:editing})">
      <label>姓名<input v-model="name" required maxlength="40"></label>
      <label>所在部门<select v-model="department" required><option v-for="t in state.teams" :key="t">{{t}}</option></select></label>
      <button :disabled="busy">{{editing?'保存员工':'新增员工'}}</button>
    </form>
    <p role="status">{{alert}}</p>
    <table><thead><tr><th>姓名</th><th>部门</th><th>操作</th></tr></thead>
      <tbody><tr v-for="p in state.people" :key="p.id"><td>{{p.name}}</td><td>{{p.department}}</td>
        <td><button class="secondary" @click="edit(p)">编辑</button>
        <button :aria-label="'删除 '+p.name" class="secondary" @click="request('remove',{id:p.id})">删除</button></td>
      </tr></tbody>
    </table>
  </main>
</template>
