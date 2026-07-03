<template>
  <div class="card">
    <div class="clock">{{ time }}</div>
    <div class="date">{{ date }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
const time = ref(''), date = ref('')
let timer
onMounted(() => {
  const tick = () => {
    const d = new Date()
    time.value = String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0')
    date.value = d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日 星期'+['日','一','二','三','四','五','六'][d.getDay()]
  }
  tick(); timer = setInterval(tick, 1000)
})
onUnmounted(() => clearInterval(timer))
</script>

<style scoped>
.card { background: linear-gradient(135deg, #1d1d1f, #2d2d3f); border-radius: 14px; padding: 18px; text-align: center; color: #fff; box-shadow: var(--shadow); }
.clock { font-size: 38px; font-weight: 300; letter-spacing: 3px; font-variant-numeric: tabular-nums; }
.date { font-size: 11px; opacity: 0.6; margin-top: 4px; }
</style>
