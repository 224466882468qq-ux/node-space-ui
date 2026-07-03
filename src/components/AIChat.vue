<template>
  <Teleport to="body">
    <div class="ai-overlay" @click.self="$emit('close')">
      <div class="ai-panel">
        <!-- Header -->
        <div class="ai-header">
          <div class="ai-header-left">
            <span class="ai-header-icon">🤖</span>
            <div>
              <span class="ai-header-title">AI 智能助手</span>
              <span class="ai-header-badge">GLM-4-Flash</span>
            </div>
          </div>
          <button class="ai-close" @click="$emit('close')">✕</button>
        </div>
        <!-- 状态栏 -->
        <div class="ai-status">
          <span :class="statusDot"></span> {{ statusText }}
        </div>

        <!-- Messages -->
        <div class="ai-msgs" ref="msgList">
          <div class="ai-empty" v-if="!msgs.length">
            你好！我是 AI 智能助手<br>由智谱 GLM-4-Flash 驱动<br>每分钟 30 次请求，超出自动排队
          </div>
          <template v-for="(m, i) in msgs" :key="i">
            <div class="ai-msg" :class="{ user: m.role === 'user' }">
              <div class="ai-avatar" v-if="m.role !== 'user'">🤖</div>
              <div class="ai-content" :class="{ user: m.role === 'user' }">{{ m.content }}</div>
            </div>
            <div class="ai-loading" v-if="i === msgs.length - 1 && loading">🤖 思考中...</div>
          </template>
        </div>

        <!-- Input -->
        <div class="ai-input">
          <input v-model="text" placeholder="问点什么..." @keyup.enter="send" :disabled="loading" />
          <button @click="send" :disabled="!text.trim() || loading">发送</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import api from '../utils/api'

const emit = defineEmits(['close'])
const msgs = ref([])
const text = ref('')
const loading = ref(false)
const msgList = ref(null)
const remaining = ref(30)
const queued = ref(0)
let statusTimer = null

const statusText = computed(() => {
  if (loading.value) return '思考中...'
  return `剩余 ${remaining.value}/30 次${queued.value > 0 ? ` · ${queued.value}人排队` : ''}`
})
const statusDot = computed(() => loading.value ? 'dot thinking' : remaining.value > 5 ? 'dot ok' : 'dot low')

async function loadStatus() {
  try {
    const s = await api.get('/ai/status')
    remaining.value = s.remaining
    queued.value = s.queued
  } catch {}
}

async function loadHistory() {
  try {
    const rows = await api.get('/ai/history')
    if (rows && rows.length) msgs.value = rows
  } catch {}
}

function scrollBottom() {
  nextTick(() => { if (msgList.value) msgList.value.scrollTop = msgList.value.scrollHeight })
}

async function send() {
  if (!text.value.trim() || loading.value) return
  const q = text.value.trim()
  text.value = ''
  msgs.value.push({ role: 'user', content: q })
  scrollBottom()
  loading.value = true

  try {
    const history = msgs.value.map(m => ({ role: m.role, content: m.content }))
    const res = await api.post('/ai/chat', { messages: history })
    msgs.value.push({ role: 'assistant', content: res.reply })
    remaining.value = res.remaining
    queued.value = res.queued ? 1 : 0
  } catch (e) {
    const errMsg = e?.response?.data?.error || e?.message || '未知错误'
    console.error('AI chat error:', errMsg, e)
    msgs.value.push({ role: 'assistant', content: '抱歉，AI 服务繁忙，请稍后再试 🙏' })
  } finally {
    loading.value = false
    scrollBottom()
  }
}

onMounted(() => { loadHistory(); loadStatus(); statusTimer = setInterval(loadStatus, 10000) })
onUnmounted(() => clearInterval(statusTimer))
</script>

<style scoped>
.ai-overlay { position: fixed; inset: 0; z-index: 500; background: rgba(0,0,0,0.3); display: flex; justify-content: flex-end; }
.ai-panel { width: 420px; max-width: 100vw; height: 100vh; height: 100dvh; background: #fff; display: flex; flex-direction: column; box-shadow: -4px 0 30px rgba(0,0,0,0.12); animation: slideIn .2s ease; }
@keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }

/* Header */
.ai-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid #f0f0f0; flex-shrink: 0; }
.ai-header-left { display: flex; align-items: center; gap: 8px; }
.ai-header-icon { font-size: 24px; }
.ai-header-title { font-size: 15px; font-weight: 600; color: #1d1d1f; display: block; }
.ai-header-badge { font-size: 10px; color: #999; margin-top: 1px; display: block; }
.ai-close { border: none; background: #f5f5f7; border-radius: 50%; width: 30px; height: 30px; font-size: 14px; cursor: pointer; color: #888; display: flex; align-items: center; justify-content: center; }
.ai-close:hover { background: #e8e8ec; color: #333; }

/* Status */
.ai-status { display: flex; align-items: center; padding: 6px 16px; font-size: 11px; color: #999; border-bottom: 1px solid #f8f8f8; gap: 8px; flex-shrink: 0; }
.dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.dot.ok { background: #4caf50; }
.dot.low { background: #ff9800; }
.dot.thinking { background: #667eea; animation: pulse 1s infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
.ai-msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.ai-empty { text-align: center; padding: 40px 16px; color: #bbb; font-size: 13px; line-height: 2; }
.ai-msg { display: flex; margin-bottom: 10px; align-items: flex-start; gap: 8px; }
.ai-msg.user { justify-content: flex-end; }
.ai-avatar { width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0; background: linear-gradient(135deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; font-size: 16px; }
.ai-content { padding: 10px 14px; border-radius: 18px; font-size: 14px; line-height: 1.6; background: #f0f0f5; color: #333; max-width: 75%; word-break: break-word; white-space: pre-wrap; }
.ai-content.user { background: linear-gradient(135deg, #ff6b81, #ff4471); color: #fff; }
.ai-loading { text-align: center; font-size: 12px; color: #bbb; padding: 4px; }

.ai-input { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid #f0f0f0; flex-shrink: 0; }
.ai-input input { flex: 1; padding: 9px 14px; border: 1px solid #eee; border-radius: 20px; font-size: 13px; outline: none; }
.ai-input input:focus { border-color: #667eea; }
.ai-input button { padding: 8px 18px; border: none; border-radius: 18px; background: linear-gradient(135deg, #667eea, #764ba2); color: #fff; font-size: 13px; cursor: pointer; }
.ai-input button:disabled { opacity: 0.4; }

@media (max-width: 767px) { .ai-panel { width: 100%; } }
</style>
